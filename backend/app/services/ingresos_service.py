from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, select
from fastapi import HTTPException, status
from datetime import datetime, time

from app.models.models import Ingreso, IngresoDetalle, Inventario, Ubicacion, Producto, Usuario, Entidad, Vehiculo
from app.schemas.schemas import IngresoCreate
from app.services import capacidad_service


def procesar_ingreso_mercaderia(ingreso_data: IngresoCreate, usuario: Usuario, db: Session) -> Ingreso:
    """
    Ejecuta una transacción ACID que:
    1. Registra la cabecera de Ingreso (proveedor, transporte, etc.).
    2. Registra el detalle por ítem (con volumen_total_m3 y peso_total_kg).
    3. Suma/crea stock en la ubicación por defecto CUARENTENA-0-0.
    4. Valida que la cuarentena tenga capacidad suficiente en m3 y kg.
    """
    try:
        # 1. Obtener la ubicación por defecto CUARENTENA-0-0 (bloqueada para validar capacidad)
        ub_cuarentena = (
            db.query(Ubicacion)
            .filter(Ubicacion.codigo_ubicacion == "CUARENTENA-0-0")
            .with_for_update()
            .first()
        )
        if not ub_cuarentena:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Ubicación por defecto 'CUARENTENA-0-0' no encontrada en el sistema."
            )

        def clean_str(val):
            return val if val and val.strip() != "" else None

        # 2. Crear Registro de Cabecera
        nuevo_ingreso = Ingreso(
            proveedor_id=ingreso_data.proveedor_id,
            empresa_transporte_id=ingreso_data.empresa_transporte_id,
            chofer_id=ingreso_data.chofer_id,
            vehiculo_id=ingreso_data.vehiculo_id,
            nro_factura=clean_str(ingreso_data.nro_factura),
            nro_remision=clean_str(ingreso_data.nro_remision),
            usuario_ingreso_id=usuario.id
        )
        db.add(nuevo_ingreso)
        db.flush()  # Asigna ID a nuevo_ingreso sin hacer commit final todavía

        # 3. Validar productos y calcular totales por ítem
        items_procesados = []
        for item in ingreso_data.detalles:
            prod = db.query(Producto).filter(Producto.id == item.producto_id).first()
            if not prod:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Producto ID {item.producto_id} no encontrado."
                )

            vol_total = (prod.volumen_m3 or 0) * item.cantidad
            peso_total = (prod.peso_kg or 0) * item.cantidad

            items_procesados.append((item, prod, vol_total, peso_total))

        total_m3 = sum((item[2] for item in items_procesados), 0)
        total_kg = sum((item[3] for item in items_procesados), 0)
        capacidad_service.validar_capacidad_ubicacion(
            db, ub_cuarentena, total_m3, total_kg
        )

        # 4. Iterar Detalles: insertar y impactar inventario
        for item, prod, vol_total, peso_total in items_procesados:
            # A. Insertar Detalle de Ingreso (mantiene tracking de m3 y peso)
            detalle = IngresoDetalle(
                ingreso_id=nuevo_ingreso.id,
                producto_id=item.producto_id,
                cantidad=item.cantidad,
                volumen_total_m3=vol_total,
                peso_total_kg=peso_total
            )
            db.add(detalle)

            # B. Impactar en Inventario (CUARENTENA)
            stock_existente = db.query(Inventario).filter(
                Inventario.producto_id == item.producto_id,
                Inventario.ubicacion_id == ub_cuarentena.id
            ).first()

            if stock_existente:
                stock_existente.cantidad += item.cantidad
            else:
                nuevo_stock = Inventario(
                    producto_id=item.producto_id,
                    ubicacion_id=ub_cuarentena.id,
                    cantidad=item.cantidad
                )
                db.add(nuevo_stock)

        # Confirmar la transacción completa
        db.commit()
        db.refresh(nuevo_ingreso)
        return nuevo_ingreso

    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error en la transacción de ingreso: {str(e)}"
        )


def obtener_reporte_ingresos(
    db: Session,
    fecha_desde=None,
    fecha_hasta=None,
    nro_factura=None,
    nro_remision=None,
    codigo=None,
    proveedor_id=None,
    page: int = 1,
    page_size: int = 20
):
    ProveedorAlias = aliased(Entidad)
    TransporteAlias = aliased(Entidad)
    ChoferAlias = aliased(Entidad)

    query = (
        db.query(
            Ingreso.id.label("ingreso_id"),
            Ingreso.fecha_ingreso,
            func.concat(Usuario.nombre, ' ', Usuario.apellido).label("usuario_ingreso"),
            ProveedorAlias.ruc_ci.label("proveedor_ruc"),
            ProveedorAlias.razon_social_nombre.label("proveedor_nombre"),
            TransporteAlias.razon_social_nombre.label("empresa_transporte"),
            ChoferAlias.razon_social_nombre.label("chofer"),
            Vehiculo.matricula.label("vehiculo"),
            Ingreso.nro_factura,
            Ingreso.nro_remision,
            Producto.codigo,
            Producto.descripcion,
            IngresoDetalle.cantidad,
            IngresoDetalle.volumen_total_m3,
            IngresoDetalle.peso_total_kg
        )
        .join(IngresoDetalle, IngresoDetalle.ingreso_id == Ingreso.id)
        .join(Producto, IngresoDetalle.producto_id == Producto.id)
        .join(Usuario, Ingreso.usuario_ingreso_id == Usuario.id)
        .outerjoin(ProveedorAlias, Ingreso.proveedor_id == ProveedorAlias.id)
        .outerjoin(TransporteAlias, Ingreso.empresa_transporte_id == TransporteAlias.id)
        .outerjoin(ChoferAlias, Ingreso.chofer_id == ChoferAlias.id)
        .outerjoin(Vehiculo, Ingreso.vehiculo_id == Vehiculo.id)
    )

    if fecha_desde:
        query = query.filter(Ingreso.fecha_ingreso >= datetime.combine(fecha_desde, time.min))
    if fecha_hasta:
        query = query.filter(Ingreso.fecha_ingreso <= datetime.combine(fecha_hasta, time.max))
    if nro_factura:
        query = query.filter(Ingreso.nro_factura.ilike(f"%{nro_factura.strip()}%"))
    if nro_remision:
        query = query.filter(Ingreso.nro_remision.ilike(f"%{nro_remision.strip()}%"))
    if codigo:
        query = query.filter(Producto.codigo.ilike(f"%{codigo.strip()}%"))
    if proveedor_id:
        query = query.filter(Ingreso.proveedor_id == proveedor_id)

    sub = query.subquery()
    total = db.scalar(select(func.count()).select_from(sub)) or 0
    suma = db.execute(
        select(
            func.coalesce(func.sum(sub.c.cantidad), 0),
            func.coalesce(func.sum(sub.c.volumen_total_m3), 0),
            func.coalesce(func.sum(sub.c.peso_total_kg), 0),
        )
    ).one()

    items = query.order_by(
        Ingreso.fecha_ingreso.desc(), Ingreso.id.desc(), IngresoDetalle.id
    ).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "items": items,
        "total": total,
        "totales": {
            "cantidad": int(suma[0]),
            "volumen": float(suma[1]),
            "peso": float(suma[2]),
        },
    }