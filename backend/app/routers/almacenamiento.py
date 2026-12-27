from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.models import Inventario, Producto, Usuario, Ubicacion
from app.schemas.schemas import (
    InventarioPage,
    TransferenciaBulkRequest,
    TransferenciaBulkResponse,
    TransferenciaStockRequest,
    UbicacionCapacidadOut,
)
from app.core.security import get_current_user
from app.services import capacidad_service
from app.services.almacenamiento_service import (
    ejecutar_transferencia_stock,
    procesar_transferencias_bulk,
)

router = APIRouter(prefix="/almacenamiento", tags=["Inventario y Almacenamiento"])

@router.get("/ubicaciones", response_model=list[UbicacionCapacidadOut])
def listar_ubicaciones(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    return capacidad_service.listar_ubicaciones_con_capacidad(db)

def _filtrar_inventario(query, ubicacion_id, q, proveedor_id=None, codigo=None):
    if ubicacion_id is not None:
        query = query.filter(Inventario.ubicacion_id == ubicacion_id)
    if proveedor_id is not None:
        query = query.filter(Producto.proveedor_id == proveedor_id)
    if codigo and codigo.strip():
        query = query.filter(func.lower(Producto.codigo) == codigo.strip().lower())
    if q and q.strip():
        termino = q.strip()
        query = query.filter(or_(
            Producto.codigo.icontains(termino, autoescape=True),
            Producto.descripcion.icontains(termino, autoescape=True),
        ))
    return query


@router.get("/inventario", response_model=InventarioPage)
def listar_inventario(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    ubicacion_id: int | None = Query(None),
    proveedor_id: int | None = Query(None),
    q: str | None = Query(None, max_length=100),
    codigo: str | None = Query(None, max_length=50),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Consulta paginada de existencias, con totales de peso y volumen sobre todo el filtro."""
    base = (
        db.query(
            Inventario.id,
            Inventario.cantidad,
            Producto.peso_kg,
            Producto.volumen_m3,
        )
        .join(Producto, Producto.id == Inventario.producto_id)
    )
    base = _filtrar_inventario(base, ubicacion_id, q, proveedor_id, codigo)
    sub = base.subquery()

    total = db.scalar(select(func.count()).select_from(sub)) or 0
    sumas = db.execute(
        select(
            func.coalesce(func.sum(sub.c.cantidad), 0),
            func.coalesce(func.sum(sub.c.cantidad * sub.c.peso_kg), 0),
            func.coalesce(func.sum(sub.c.cantidad * sub.c.volumen_m3), 0),
        )
    ).one()

    query = (
        db.query(Inventario)
        .join(Producto, Producto.id == Inventario.producto_id)
        .options(joinedload(Inventario.producto))
    )
    query = _filtrar_inventario(query, ubicacion_id, q, proveedor_id, codigo)
    items = query.order_by(Inventario.id).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "totales": {
            "cantidad": int(sumas[0] or 0),
            "peso_kg": float(sumas[1] or 0),
            "volumen_m3": float(sumas[2] or 0),
        },
    }

@router.post("/transferencia")
def transferir_stock(
    transferencia_data: TransferenciaStockRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Mueve existencias de una ubicacion a otra validando la capacidad del destino."""
    return ejecutar_transferencia_stock(transferencia_data, db)


@router.post("/transferencias/bulk", response_model=TransferenciaBulkResponse)
def transferir_stock_bulk(
    bulk_data: TransferenciaBulkRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Mueve existencias en lote, aplicando las filas validas y devolviendo los rechazos."""
    return procesar_transferencias_bulk(bulk_data, db)