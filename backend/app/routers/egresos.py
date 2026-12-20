from fastapi import APIRouter, Body, Depends, status, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from datetime import date

from app.database import get_db
from app.schemas.schemas import (
    DevolucionStockRequest,
    PedidoEgresoCreate,
    PedidoEgresoUpdate,
    PedidoEgresoOut,
    CambiarStatusEgresoRequest,
    ReporteEgresoItemOut,
    ReportePage,
    PedidoEgresoPage,
)
from app.models.models import PedidoEgreso, PedidoEgresoAsignacion, PedidoEgresoDetalle, Usuario
from app.core.security import get_current_user
from app.services import egresos_service

router = APIRouter(prefix="/egresos", tags=["Egresos"])

@router.get("/", response_model=PedidoEgresoPage)
def listar_pedidos(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    status: Optional[str] = Query(None, alias="status"),
    q: Optional[str] = Query(None, max_length=100),
    entregas_hoy: bool = Query(False, description="Solo entregas completadas con fecha de despacho de hoy"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    filtros = []
    hoy = date.today()
    if status == 'entregado':
        filtros.append(PedidoEgreso.status == 'entregado')
        filtros.append(PedidoEgreso.fecha_despacho_requerida == hoy)
    elif status:
        filtros.append(PedidoEgreso.status == status)
    else:
        filtros.append(or_(
            PedidoEgreso.status != 'entregado',
            and_(PedidoEgreso.status == 'entregado', PedidoEgreso.fecha_despacho_requerida == hoy),
        ))
    if q and q.strip():
        termino = q.strip()
        filtros.append(or_(
            PedidoEgreso.nro_factura.icontains(termino, autoescape=True),
            PedidoEgreso.nro_remision.icontains(termino, autoescape=True),
        ))

    if entregas_hoy:
        filtros.append(and_(
            PedidoEgreso.status == 'entregado',
            PedidoEgreso.fecha_despacho_requerida == hoy,
        ))

    query = db.query(PedidoEgreso).filter(*filtros)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0

    items = query.options(
        joinedload(PedidoEgreso.consignatario),
        joinedload(PedidoEgreso.empresa_transporte),
        joinedload(PedidoEgreso.chofer),
        joinedload(PedidoEgreso.vehiculo),
        joinedload(PedidoEgreso.detalles).joinedload(PedidoEgresoDetalle.producto),
        joinedload(PedidoEgreso.detalles)
        .joinedload(PedidoEgresoDetalle.asignaciones)
        .joinedload(PedidoEgresoAsignacion.ubicacion),
    ).order_by(PedidoEgreso.id.desc()).offset((page - 1) * page_size).limit(page_size).all()

    return {"items": items, "total": total, "page": page, "page_size": page_size}

@router.get("/reporte", response_model=ReportePage[ReporteEgresoItemOut])
def consultar_reporte_egresos(
    creacion_desde: Optional[date] = Query(None),
    creacion_hasta: Optional[date] = Query(None),
    despacho_desde: Optional[date] = Query(None),
    despacho_hasta: Optional[date] = Query(None),
    estado: Optional[str] = Query(None, alias="status"),
    consignatario_id: Optional[int] = Query(None),
    proveedor_id: Optional[int] = Query(None),
    nro_factura: Optional[str] = Query(None),
    nro_remision: Optional[str] = Query(None),
    codigo: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Consulta el reporte detallado de egresos con multiples filtros."""
    resultado = egresos_service.obtener_reporte_egresos(
        db=db,
        creacion_desde=creacion_desde,
        creacion_hasta=creacion_hasta,
        despacho_desde=despacho_desde,
        despacho_hasta=despacho_hasta,
        status=estado,
        consignatario_id=consignatario_id,
        proveedor_id=proveedor_id,
        nro_factura=nro_factura,
        nro_remision=nro_remision,
        codigo=codigo,
        page=page,
        page_size=page_size
    )
    return {**resultado, "page": page, "page_size": page_size}

@router.post("/", response_model=PedidoEgresoOut, status_code=status.HTTP_201_CREATED)
def crear_pedido(pedido: PedidoEgresoCreate, db: Session = Depends(get_db), current_user: Usuario = Depends(get_current_user)):
    return egresos_service.crear_pedido_egreso(pedido, current_user, db)

@router.get("/{pedido_id}", response_model=PedidoEgresoOut)
def obtener_pedido(pedido_id: int, db: Session = Depends(get_db), current_user: Usuario = Depends(get_current_user)):
    pedido = (
        db.query(PedidoEgreso)
        .options(
            joinedload(PedidoEgreso.detalles).joinedload(PedidoEgresoDetalle.producto),
            joinedload(PedidoEgreso.detalles)
            .joinedload(PedidoEgresoDetalle.asignaciones)
            .joinedload(PedidoEgresoAsignacion.ubicacion),
        )
        .filter(PedidoEgreso.id == pedido_id)
        .first()
    )
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")
    return pedido

@router.put("/{pedido_id}", response_model=PedidoEgresoOut)
def actualizar_pedido(pedido_id: int, pedido: PedidoEgresoUpdate, db: Session = Depends(get_db), current_user: Usuario = Depends(get_current_user)):
    return egresos_service.actualizar_pedido_egreso(pedido_id, pedido, db)

@router.delete("/{pedido_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_pedido(
    pedido_id: int,
    payload: Optional[DevolucionStockRequest] = Body(default=None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    egresos_service.eliminar_pedido_egreso(
        pedido_id,
        db,
        payload.items if payload else None,
    )

@router.patch("/{pedido_id}/status", response_model=PedidoEgresoOut)
def cambiar_status_pedido(
    pedido_id: int,
    payload: CambiarStatusEgresoRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    return egresos_service.cambiar_status_pedido(
        pedido_id=pedido_id,
        nuevo_status=payload.nuevo_status,
        detalles_preparados=payload.detalles_preparados,
        db=db,
        devoluciones=payload.devoluciones,
    )