from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import date

from app.database import get_db
from app.models.models import Usuario
from app.schemas.schemas import KardexItemOut, Page
from app.core.security import get_current_user
from app.services.kardex_service import obtener_kardex

router = APIRouter(prefix="/kardex", tags=["kardex"])

@router.get("", response_model=Page[KardexItemOut])
def consultar_kardex(
    codigo: str = Query(..., min_length=1, max_length=100),
    proveedor_id: Optional[int] = Query(None),
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Kardex de movimientos (ingresos y egresos) con saldo acumulado."""
    codigo = codigo.strip()
    if not codigo:
        raise HTTPException(status_code=422, detail="El código / SKU es obligatorio para consultar el kardex.")
    resultado = obtener_kardex(db, codigo, fecha_desde, fecha_hasta, page, page_size, proveedor_id)
    return {
        "items": resultado["items"],
        "total": resultado["total"],
        "page": page,
        "page_size": page_size,
    }