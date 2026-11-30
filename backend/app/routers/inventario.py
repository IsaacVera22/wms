from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database import get_db
from app.schemas.schemas import StockResumenOut, StockDetalleOut, Page
from app.models.models import Usuario
from app.core.security import get_current_user
from app.services import inventario_service

router = APIRouter(prefix="/stock", tags=["Stock"])

@router.get("/resumen", response_model=Page[StockResumenOut])
def stock_resumen(
    busqueda: Optional[str] = Query(None, max_length=100),
    proveedor_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    resultado = inventario_service.stock_resumen(db, busqueda, page, page_size, proveedor_id)
    return {**resultado, "page": page, "page_size": page_size}

@router.get("/detalle", response_model=Page[StockDetalleOut])
def stock_detalle(
    busqueda: Optional[str] = Query(None, max_length=100),
    proveedor_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    resultado = inventario_service.stock_detalle(db, busqueda, page, page_size, proveedor_id)
    return {**resultado, "page": page, "page_size": page_size}