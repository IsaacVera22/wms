from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import (
    Ingreso,
    IngresoDetalle,
    Inventario,
    PedidoEgreso,
    PedidoEgresoDetalle,
    Producto,
    Usuario,
)
from app.core.security import get_current_user

router = APIRouter(prefix="/tablero", tags=["Tablero"])

_PERIODOS = ("hoy", "ayer", "mes", "mes_anterior")


def _rangos() -> dict:
    """Rangos de fecha equivalentes a los que calculaba el frontend."""
    hoy = date.today()
    mes_actual = hoy.replace(day=1)
    fin_mes_anterior_completo = mes_actual - timedelta(days=1)
    inicio_mes_anterior = fin_mes_anterior_completo.replace(day=1)
    fin_mes_anterior = date(
        fin_mes_anterior_completo.year,
        fin_mes_anterior_completo.month,
        min(hoy.day, fin_mes_anterior_completo.day),
    )

    return {
        "hoy": (hoy, hoy),
        "ayer": (hoy - timedelta(days=1), hoy - timedelta(days=1)),
        "mes": (mes_actual, hoy),
        "mes_anterior": (inicio_mes_anterior, fin_mes_anterior),
    }


def _cond(col, desde: date, hasta: date):
    return and_(
        col >= datetime.combine(desde, time.min),
        col <= datetime.combine(hasta, time.max),
    )


def _suma(col, cond):
    return func.coalesce(func.sum(case((cond, col), else_=0)), 0)


def _agregar_periodos(db: Session, fecha_col, cantidad_col, volumen_col, peso_col, desde_query):
    rangos = _rangos()
    columnas = []
    for desde, hasta in rangos.values():
        cond = _cond(fecha_col, desde, hasta)
        columnas.extend([
            _suma(cantidad_col, cond),
            _suma(volumen_col, cond),
            _suma(peso_col, cond),
        ])

    fila = db.execute(select(*columnas).select_from(desde_query[0]).join(*desde_query[1])).one()

    resultado = {}
    for i, nombre in enumerate(_PERIODOS):
        resultado[nombre] = {
            "cantidad": int(fila[i * 3] or 0),
            "volumen": float(fila[i * 3 + 1] or 0),
            "peso": float(fila[i * 3 + 2] or 0),
        }
    return resultado


@router.get("")
def obtener_tablero(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """Indicadores del tablero en 3 consultas agregadas."""
    ingresos = _agregar_periodos(
        db,
        Ingreso.fecha_ingreso,
        IngresoDetalle.cantidad,
        IngresoDetalle.volumen_total_m3,
        IngresoDetalle.peso_total_kg,
        (IngresoDetalle, (Ingreso, IngresoDetalle.ingreso_id == Ingreso.id)),
    )
    egresos = _agregar_periodos(
        db,
        PedidoEgreso.fecha_creacion,
        PedidoEgresoDetalle.cantidad,
        PedidoEgresoDetalle.volumen_total_m3,
        PedidoEgresoDetalle.peso_total_kg,
        (
            PedidoEgresoDetalle,
            (PedidoEgreso, PedidoEgresoDetalle.pedido_egreso_id == PedidoEgreso.id),
        ),
    )

    stock_peso, stock_volumen = db.execute(
        select(
            func.coalesce(func.sum(Inventario.cantidad * Producto.peso_kg), 0),
            func.coalesce(func.sum(Inventario.cantidad * Producto.volumen_m3), 0),
        )
        .select_from(Inventario)
        .join(Producto, Producto.id == Inventario.producto_id)
    ).one()

    return {
        "stock": {
            "volumen": float(stock_volumen or 0),
            "peso": float(stock_peso or 0),
        },
        "ingresos": ingresos,
        "egresos": egresos,
    }
