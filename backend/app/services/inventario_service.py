from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session
from app.models.models import Inventario, Producto, Ubicacion, Entidad

def stock_disponible_por_producto(db: Session, producto_ids):
    """Stock disponible por producto: suma todo el inventario (cuarentena incluida)."""
    ids = sorted({int(pid) for pid in (producto_ids or []) if pid is not None})
    if not ids:
        return {}
    filas = (
        db.query(Inventario.producto_id, func.coalesce(func.sum(Inventario.cantidad), 0))
        .filter(Inventario.producto_id.in_(ids))
        .group_by(Inventario.producto_id)
        .all()
    )
    return {producto_id: int(total) for producto_id, total in filas}


def _filtrar(q, busqueda):
    if busqueda and busqueda.strip():
        termino = busqueda.strip()
        q = q.filter(or_(
            Producto.codigo.icontains(termino, autoescape=True),
            Producto.descripcion.icontains(termino, autoescape=True),
        ))
    return q


def _paginar(db, q, page, page_size, orden):
    sub = q.subquery()
    total = db.scalar(select(func.count()).select_from(sub)) or 0
    items = q.order_by(*orden).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "total": total}

def stock_resumen(db: Session, busqueda: str | None = None, page: int = 1, page_size: int = 20, proveedor_id: int | None = None):
    q = (
        db.query(
            Producto.codigo,
            Producto.descripcion,
            Entidad.razon_social_nombre.label("proveedor"),
            func.sum(Inventario.cantidad).label("cantidad"),
            Producto.volumen_m3,   # NUEVO: volumen unitario del producto
            Producto.peso_kg,      # NUEVO: peso unitario del producto
        )
        .select_from(Inventario)
        .join(Producto, Producto.id == Inventario.producto_id)
        .join(Entidad, Entidad.id == Producto.proveedor_id)
        .group_by(
            Producto.id, Producto.codigo, Producto.descripcion,
            Entidad.razon_social_nombre,
            Producto.volumen_m3, Producto.peso_kg,
        )
        .having(func.sum(Inventario.cantidad) > 0)
    )
    q = _filtrar(q, busqueda)
    if proveedor_id:
        q = q.filter(Producto.proveedor_id == proveedor_id)
    return _paginar(
        db, q, page, page_size, (Producto.codigo, Producto.id)
    )

def stock_detalle(db: Session, busqueda: str | None = None, page: int = 1, page_size: int = 20, proveedor_id: int | None = None):
    q = (
        db.query(
            Inventario.id.label("id"),
            Producto.codigo,
            Producto.descripcion,
            Entidad.razon_social_nombre.label("proveedor"),
            Inventario.cantidad,
            Ubicacion.codigo_ubicacion.label("ubicacion"),
            Inventario.fecha_ingreso,
            Producto.volumen_m3,   # NUEVO: volumen unitario del producto
            Producto.peso_kg,      # NUEVO: peso unitario del producto
        )
        .select_from(Inventario)
        .join(Producto, Producto.id == Inventario.producto_id)
        .join(Entidad, Entidad.id == Producto.proveedor_id)
        .join(Ubicacion, Ubicacion.id == Inventario.ubicacion_id)
        .filter(Inventario.cantidad > 0)
    )
    q = _filtrar(q, busqueda)
    if proveedor_id:
        q = q.filter(Producto.proveedor_id == proveedor_id)
    return _paginar(
        db, q, page, page_size,
        (Producto.codigo, Inventario.fecha_ingreso, Inventario.id),
    )