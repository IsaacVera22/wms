from fastapi import APIRouter, Depends, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date

from app.database import get_db
from app.models.models import Ingreso, Usuario
from app.schemas.schemas import IngresoCreate, IngresoOut, ReporteIngresoItemOut, ReportePage, UbicacionCapacidadOut
from app.core.security import get_current_user
from app.services import capacidad_service
from app.services.ingresos_service import procesar_ingreso_mercaderia, obtener_reporte_ingresos

router = APIRouter(prefix="/ingresos", tags=["Recepcion / Ingresos"])

@router.get("", response_model=List[IngresoOut])
def listar_ingresos(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Obtiene el historial de recepciones/ingresos registrados."""
    return db.query(Ingreso).all()

@router.get("/reporte", response_model=ReportePage[ReporteIngresoItemOut])
def consultar_reporte_ingresos(
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    nro_factura: Optional[str] = Query(None),
    nro_remision: Optional[str] = Query(None),
    codigo: Optional[str] = Query(None),
    proveedor_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Consulta el reporte detallado de productos ingresados con multiples filtros."""
    resultado = obtener_reporte_ingresos(
        db=db,
        fecha_desde=fecha_desde,
        fecha_hasta=fecha_hasta,
        nro_factura=nro_factura,
        nro_remision=nro_remision,
        codigo=codigo,
        proveedor_id=proveedor_id,
        page=page,
        page_size=page_size
    )
    return {**resultado, "page": page, "page_size": page_size}

@router.get("/cuarentena/capacidad", response_model=UbicacionCapacidadOut)
def consultar_capacidad_cuarentena(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Capacidad, ocupacion y disponibilidad actual de la ubicacion de cuarentena."""
    return capacidad_service.obtener_capacidad_cuarentena(db)

@router.post("", response_model=IngresoOut, status_code=status.HTTP_201_CREATED)
def registrar_ingreso(
    ingreso_data: IngresoCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Registra la recepcion e ingreso de mercaderia al deposito (impacta en Cuarentena)."""
    return procesar_ingreso_mercaderia(ingreso_data, current_user, db)