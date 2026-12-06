from sqlalchemy.orm import Session
from sqlalchemy import func, literal, cast, null, select, String
from datetime import datetime, time

from app.models.models import (
    Ingreso, IngresoDetalle, PedidoEgreso, PedidoEgresoDetalle, Producto
)

def obtener_kardex(db: Session, codigo: str | None = None, fecha_desde=None, fecha_hasta=None, page=1, page_size=20, proveedor_id: int | None = None):
    codigo = (codigo or "").strip() or None

    ingresos = (
        db.query(
            Producto.id.label("producto_id"),
            Producto.codigo.label("codigo"),
            Producto.descripcion.label("descripcion"),
            Ingreso.fecha_ingreso.label("fecha"),
            literal("ingreso").label("tipo"),
            literal(0).label("orden"),
            IngresoDetalle.id.label("mov_id"),
            Ingreso.nro_factura.label("factura_ingreso"),
            cast(null(), String).label("factura_egreso"),
            IngresoDetalle.cantidad.label("cantidad"),
        )
        .join(Ingreso, IngresoDetalle.ingreso_id == Ingreso.id)
        .join(Producto, IngresoDetalle.producto_id == Producto.id)
    )

    egresos = (
        db.query(
            Producto.id.label("producto_id"),
            Producto.codigo.label("codigo"),
            Producto.descripcion.label("descripcion"),
            PedidoEgreso.fecha_creacion.label("fecha"),
            literal("egreso").label("tipo"),
            literal(1).label("orden"),
            PedidoEgresoDetalle.id.label("mov_id"),
            cast(null(), String).label("factura_ingreso"),
            PedidoEgreso.nro_factura.label("factura_egreso"),
            (-PedidoEgresoDetalle.cantidad).label("cantidad"),
        )
        .join(PedidoEgreso, PedidoEgresoDetalle.pedido_egreso_id == PedidoEgreso.id)
        .join(Producto, PedidoEgresoDetalle.producto_id == Producto.id)
    )

    if codigo:
        ingresos = ingresos.filter(Producto.codigo.ilike(codigo))
        egresos = egresos.filter(Producto.codigo.ilike(codigo))
    if proveedor_id:
        ingresos = ingresos.filter(Producto.proveedor_id == proveedor_id)
        egresos = egresos.filter(Producto.proveedor_id == proveedor_id)

    m = ingresos.union_all(egresos).subquery()

    con_saldo = db.query(
        m.c.producto_id, m.c.codigo, m.c.descripcion,
        m.c.fecha, m.c.tipo, m.c.orden, m.c.mov_id,
        m.c.factura_ingreso, m.c.factura_egreso, m.c.cantidad,
        func.sum(m.c.cantidad).over(
            partition_by=m.c.producto_id,
            order_by=(m.c.fecha, m.c.orden, m.c.mov_id)
        ).label("saldo")
    ).subquery()

    q = db.query(con_saldo)
    if fecha_desde:
        q = q.filter(con_saldo.c.fecha >= datetime.combine(fecha_desde, time.min))
    if fecha_hasta:
        q = q.filter(con_saldo.c.fecha <= datetime.combine(fecha_hasta, time.max))

    total = db.scalar(select(func.count()).select_from(q.subquery())) or 0

    items = q.order_by(
        con_saldo.c.producto_id, con_saldo.c.fecha, con_saldo.c.orden, con_saldo.c.mov_id
    ).offset((page - 1) * page_size).limit(page_size).all()

    return {"items": items, "total": total}