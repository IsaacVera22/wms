from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import (
    Inventario,
    PedidoEgreso,
    PedidoEgresoAsignacion,
    PedidoEgresoDetalle,
    Producto,
    Ubicacion,
)

EPS_M3 = Decimal("0.000001")
EPS_KG = Decimal("0.005")
Q_M3 = Decimal("0.000001")
Q_KG = Decimal("0.01")


def _dec(valor) -> Decimal:
    if valor is None:
        return Decimal("0")
    return Decimal(str(valor))


def _m3(valor: Decimal) -> Decimal:
    return _dec(valor).quantize(Q_M3, rounding=ROUND_HALF_UP)


def _kg(valor: Decimal) -> Decimal:
    return _dec(valor).quantize(Q_KG, rounding=ROUND_HALF_UP)


def _separar_miles(entero: str) -> str:
    return f"{int(entero):,}".replace(",", ".")


def _fmt_decimal(valor: Decimal, decimales: int, minimo: int = 0) -> str:
    cuantizado = valor.quantize(Decimal(1).scaleb(-decimales), rounding=ROUND_HALF_UP)
    signo = "-" if cuantizado < 0 else ""
    texto = f"{abs(cuantizado):.{decimales}f}"
    entero, _, fraccion = texto.partition(".")
    fraccion = fraccion.rstrip("0")
    if len(fraccion) < minimo:
        fraccion = fraccion.ljust(minimo, "0")
    entero_con_sep = _separar_miles(entero)
    return f"{signo}{entero_con_sep},{fraccion}" if fraccion else f"{signo}{entero_con_sep}"


def _fmt_m3(valor) -> str:
    numero = _dec(valor)
    if 0 < numero < Decimal("0.001"):
        return "< 0,001"
    return _fmt_decimal(numero, 3)


def _fmt_kg(valor) -> str:
    return _fmt_decimal(_dec(valor), 2, minimo=2)


def obtener_ocupaciones(db: Session, ubicacion_ids=None) -> dict[int, dict]:
    """Ocupacion por ubicacion = stock en inventario + asignaciones de egresos pendientes."""
    ids = None
    if ubicacion_ids is not None:
        ids = sorted({int(uid) for uid in ubicacion_ids if uid is not None})
        if not ids:
            return {}

    resultado: dict[int, dict] = {}

    query_inv = (
        db.query(
            Inventario.ubicacion_id,
            func.coalesce(func.sum(Inventario.cantidad * Producto.volumen_m3), 0),
            func.coalesce(func.sum(Inventario.cantidad * Producto.peso_kg), 0),
        )
        .join(Producto, Producto.id == Inventario.producto_id)
        .group_by(Inventario.ubicacion_id)
    )
    if ids is not None:
        query_inv = query_inv.filter(Inventario.ubicacion_id.in_(ids))

    for ubicacion_id, m3, kg in query_inv.all():
        entrada = resultado.setdefault(ubicacion_id, {"m3": Decimal("0"), "kg": Decimal("0")})
        entrada["m3"] += _dec(m3)
        entrada["kg"] += _dec(kg)

    query_pend = (
        db.query(
            PedidoEgresoAsignacion.ubicacion_id,
            func.coalesce(func.sum(PedidoEgresoAsignacion.cantidad * Producto.volumen_m3), 0),
            func.coalesce(func.sum(PedidoEgresoAsignacion.cantidad * Producto.peso_kg), 0),
        )
        .join(PedidoEgresoDetalle, PedidoEgresoDetalle.id == PedidoEgresoAsignacion.detalle_id)
        .join(PedidoEgreso, PedidoEgreso.id == PedidoEgresoDetalle.pedido_egreso_id)
        .join(Producto, Producto.id == PedidoEgresoAsignacion.producto_id)
        .filter(PedidoEgreso.status == "pendiente")
        .group_by(PedidoEgresoAsignacion.ubicacion_id)
    )
    if ids is not None:
        query_pend = query_pend.filter(PedidoEgresoAsignacion.ubicacion_id.in_(ids))

    for ubicacion_id, m3, kg in query_pend.all():
        entrada = resultado.setdefault(ubicacion_id, {"m3": Decimal("0"), "kg": Decimal("0")})
        entrada["m3"] += _dec(m3)
        entrada["kg"] += _dec(kg)

    return resultado


def calcular_ocupacion_ubicacion(db: Session, ubicacion_id: int) -> tuple[Decimal, Decimal]:
    ocupaciones = obtener_ocupaciones(db, [ubicacion_id])
    datos = ocupaciones.get(int(ubicacion_id), {"m3": Decimal("0"), "kg": Decimal("0")})
    return _dec(datos["m3"]), _dec(datos["kg"])


def construir_capacidad_out(ubicacion: Ubicacion, ocupado_m3, ocupado_kg) -> dict:
    capacidad_m3 = _dec(ubicacion.capacidad_m3)
    capacidad_kg = _dec(ubicacion.capacidad_kg)
    ocupado_m3 = _dec(ocupado_m3)
    ocupado_kg = _dec(ocupado_kg)
    disponible_m3 = max(capacidad_m3 - ocupado_m3, Decimal("0"))
    disponible_kg = max(capacidad_kg - ocupado_kg, Decimal("0"))
    return {
        "id": ubicacion.id,
        "codigo_ubicacion": ubicacion.codigo_ubicacion,
        "rack": ubicacion.rack,
        "modulo": ubicacion.modulo,
        "nivel": ubicacion.nivel,
        "es_cuarentena": bool(ubicacion.es_cuarentena),
        "capacidad_m3": float(_m3(capacidad_m3)),
        "capacidad_kg": float(_kg(capacidad_kg)),
        "ocupado_m3": float(_m3(ocupado_m3)),
        "ocupado_kg": float(_kg(ocupado_kg)),
        "disponible_m3": float(_m3(disponible_m3)),
        "disponible_kg": float(_kg(disponible_kg)),
    }


def obtener_capacidad_ubicacion(db: Session, ubicacion_id: int) -> dict | None:
    ubicacion = db.query(Ubicacion).filter(Ubicacion.id == ubicacion_id).first()
    if not ubicacion:
        return None
    ocupado_m3, ocupado_kg = calcular_ocupacion_ubicacion(db, ubicacion.id)
    return construir_capacidad_out(ubicacion, ocupado_m3, ocupado_kg)


def listar_ubicaciones_con_capacidad(db: Session) -> list[dict]:
    ubicaciones = db.query(Ubicacion).order_by(Ubicacion.rack, Ubicacion.modulo, Ubicacion.nivel, Ubicacion.id).all()
    ocupaciones = obtener_ocupaciones(db, [u.id for u in ubicaciones])
    resultado = []
    for ubicacion in ubicaciones:
        datos = ocupaciones.get(ubicacion.id, {"m3": Decimal("0"), "kg": Decimal("0")})
        resultado.append(construir_capacidad_out(ubicacion, datos["m3"], datos["kg"]))
    return resultado


def obtener_cuarentena(db: Session) -> Ubicacion | None:
    return (
        db.query(Ubicacion)
        .filter(Ubicacion.es_cuarentena == True)  # noqa: E712
        .order_by(Ubicacion.id.asc())
        .first()
    )


def obtener_capacidad_cuarentena(db: Session) -> dict:
    ubicacion = obtener_cuarentena(db)
    if not ubicacion:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ubicación de cuarentena no encontrada en el sistema.",
        )
    ocupado_m3, ocupado_kg = calcular_ocupacion_ubicacion(db, ubicacion.id)
    return construir_capacidad_out(ubicacion, ocupado_m3, ocupado_kg)


def mensaje_exceso_capacidad(
    codigo_ubicacion: str | None,
    necesario_m3: Decimal,
    necesario_kg: Decimal,
    disponible_m3: Decimal,
    disponible_kg: Decimal,
) -> str | None:
    partes = []
    if necesario_m3 > disponible_m3 + EPS_M3:
        partes.append(
            f"Volumen: se requieren {_fmt_m3(necesario_m3)} m³ y hay disponibles {_fmt_m3(disponible_m3)} m³"
        )
    if necesario_kg > disponible_kg + EPS_KG:
        partes.append(
            f"Peso: se requieren {_fmt_kg(necesario_kg)} kg y hay disponibles {_fmt_kg(disponible_kg)} kg"
        )
    if not partes:
        return None
    nombre = codigo_ubicacion or "la ubicación"
    return f"Capacidad insuficiente en {nombre}. " + ". ".join(partes) + "."


def validar_capacidad_ubicacion(
    db: Session,
    ubicacion: Ubicacion,
    necesario_m3,
    necesario_kg,
    ocupado_m3=None,
    ocupado_kg=None,
):
    """Valida que la ubicacion tenga capacidad libre suficiente en m3 y kg."""
    if ocupado_m3 is None or ocupado_kg is None:
        ocupado_m3, ocupado_kg = calcular_ocupacion_ubicacion(db, ubicacion.id)

    capacidad_m3 = _dec(ubicacion.capacidad_m3)
    capacidad_kg = _dec(ubicacion.capacidad_kg)
    disponible_m3 = max(capacidad_m3 - _dec(ocupado_m3), Decimal("0"))
    disponible_kg = max(capacidad_kg - _dec(ocupado_kg), Decimal("0"))

    mensaje = mensaje_exceso_capacidad(
        ubicacion.codigo_ubicacion,
        _dec(necesario_m3),
        _dec(necesario_kg),
        disponible_m3,
        disponible_kg,
    )
    if mensaje:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=mensaje)


def validar_capacidad_no_menor_ocupacion(
    db: Session,
    ubicacion: Ubicacion,
    nueva_capacidad_m3,
    nueva_capacidad_kg,
):
    ocupado_m3, ocupado_kg = calcular_ocupacion_ubicacion(db, ubicacion.id)
    nueva_m3 = _dec(nueva_capacidad_m3)
    nueva_kg = _dec(nueva_capacidad_kg)

    if nueva_m3 + EPS_M3 >= ocupado_m3 and nueva_kg + EPS_KG >= ocupado_kg:
        return

    codigo = ubicacion.codigo_ubicacion or str(ubicacion.id)
    mensaje = (
        f"No se puede guardar. La ubicación {codigo} tiene una ocupación actual de "
        f"{_fmt_m3(ocupado_m3)} m³ / {_fmt_kg(ocupado_kg)} kg y la capacidad indicada es "
        f"{_fmt_m3(nueva_m3)} m³ / {_fmt_kg(nueva_kg)} kg. "
        "La capacidad no puede quedar por debajo de la ocupación."
    )
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "code": "capacidad_menor_ocupacion",
            "mensaje": mensaje,
            "ubicacion_id": ubicacion.id,
            "codigo_ubicacion": ubicacion.codigo_ubicacion,
            "ocupado_m3": float(_m3(ocupado_m3)),
            "ocupado_kg": float(_kg(ocupado_kg)),
            "capacidad_m3": float(_m3(nueva_m3)),
            "capacidad_kg": float(_kg(nueva_kg)),
            "exceso_m3": float(_m3(max(ocupado_m3 - nueva_m3, Decimal("0")))),
            "exceso_kg": float(_kg(max(ocupado_kg - nueva_kg, Decimal("0")))),
        },
    )


def validar_edicion_producto(
    db: Session,
    producto: Producto,
    alto_cm,
    largo_cm,
    ancho_cm,
    peso_kg,
):
    """Valida que el cambio de dimensiones/peso no exceda la capacidad de las ubicaciones afectadas."""
    volumen_viejo = _m3(_dec(producto.volumen_m3))
    volumen_nuevo = _m3(
        _dec(alto_cm) * _dec(largo_cm) * _dec(ancho_cm) / Decimal("1000000")
    )
    peso_viejo = _kg(_dec(producto.peso_kg))
    peso_nuevo = _kg(_dec(peso_kg))

    if volumen_viejo == volumen_nuevo and peso_viejo == peso_nuevo:
        return

    unidades_por_ubicacion: dict[int, Decimal] = {}

    for ubicacion_id, cantidad in (
        db.query(Inventario.ubicacion_id, func.coalesce(func.sum(Inventario.cantidad), 0))
        .filter(Inventario.producto_id == producto.id, Inventario.cantidad > 0)
        .group_by(Inventario.ubicacion_id)
        .all()
    ):
        unidades_por_ubicacion[ubicacion_id] = (
            unidades_por_ubicacion.get(ubicacion_id, Decimal("0")) + _dec(cantidad)
        )

    for ubicacion_id, cantidad in (
        db.query(
            PedidoEgresoAsignacion.ubicacion_id,
            func.coalesce(func.sum(PedidoEgresoAsignacion.cantidad), 0),
        )
        .join(PedidoEgresoDetalle, PedidoEgresoDetalle.id == PedidoEgresoAsignacion.detalle_id)
        .join(PedidoEgreso, PedidoEgreso.id == PedidoEgresoDetalle.pedido_egreso_id)
        .filter(
            PedidoEgresoAsignacion.producto_id == producto.id,
            PedidoEgreso.status == "pendiente",
        )
        .group_by(PedidoEgresoAsignacion.ubicacion_id)
        .all()
    ):
        unidades_por_ubicacion[ubicacion_id] = (
            unidades_por_ubicacion.get(ubicacion_id, Decimal("0")) + _dec(cantidad)
        )

    if not unidades_por_ubicacion:
        return

    ubicaciones = {
        u.id: u
        for u in db.query(Ubicacion).filter(Ubicacion.id.in_(list(unidades_por_ubicacion.keys()))).all()
    }
    ocupaciones = obtener_ocupaciones(db, list(unidades_por_ubicacion.keys()))

    afectadas = []
    for ubicacion_id, unidades in unidades_por_ubicacion.items():
        ubicacion = ubicaciones.get(ubicacion_id)
        if not ubicacion:
            continue
        datos = ocupaciones.get(ubicacion_id, {"m3": Decimal("0"), "kg": Decimal("0")})
        ocupado_m3 = _dec(datos["m3"]) - (unidades * volumen_viejo) + (unidades * volumen_nuevo)
        ocupado_kg = _dec(datos["kg"]) - (unidades * peso_viejo) + (unidades * peso_nuevo)
        capacidad_m3 = _dec(ubicacion.capacidad_m3)
        capacidad_kg = _dec(ubicacion.capacidad_kg)

        if ocupado_m3 > capacidad_m3 + EPS_M3 or ocupado_kg > capacidad_kg + EPS_KG:
            codigo = ubicacion.codigo_ubicacion or str(ubicacion.id)
            afectadas.append(
                {
                    "ubicacion_id": ubicacion.id,
                    "codigo_ubicacion": ubicacion.codigo_ubicacion,
                    "ocupado_m3": float(_m3(ocupado_m3)),
                    "ocupado_kg": float(_kg(ocupado_kg)),
                    "capacidad_m3": float(_m3(capacidad_m3)),
                    "capacidad_kg": float(_kg(capacidad_kg)),
                    "exceso_m3": float(_m3(max(ocupado_m3 - capacidad_m3, Decimal("0")))),
                    "exceso_kg": float(_kg(max(ocupado_kg - capacidad_kg, Decimal("0")))),
                    "mensaje": (
                        f"No se puede guardar. La ubicación {codigo} quedaría con "
                        f"{_fmt_m3(ocupado_m3)} m³ / {_fmt_kg(ocupado_kg)} kg y su capacidad es "
                        f"{_fmt_m3(capacidad_m3)} m³ / {_fmt_kg(capacidad_kg)} kg. "
                        "Libere espacio o aumente la capacidad de la ubicación."
                    ),
                }
            )

    if afectadas:
        lineas = [item["mensaje"] for item in afectadas]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "capacidad_producto",
                "mensaje": "\n".join(lineas),
                "ubicaciones": afectadas,
            },
        )
