from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, select
from fastapi import HTTPException, status
from datetime import datetime, time

from app.models.models import Ingreso, IngresoDetalle, Inventario, Ubicacion, Producto, Usuario, Entidad, Vehiculo
from app.schemas.schemas import IngresoCreate


def procesar_ingreso_mercaderia(ingreso_data: IngresoCreate, usuario: Usuario, db: Session) -> Ingreso:
    """
    Ejecuta una transacción ACID que:
    1. Registra la cabecera de Ingreso (proveedor, transporte, etc.).
    2. Registra el detalle por ítem.
    3. Suma/crea stock en la ubicación física de CUARENTENA.
    """
    try:
        # 1. Obtener ID de la ubicación de CUARENTENA
        ub_cuarentena = db.query(Ubicacion).filter(Ubicacion.rack == "CUARENTENA").first()
        if not ub_cuarentena:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Ubicación por defecto 'CUARENTENA' no encontrada en el sistema."
            )

        def clean_str(val):
            return val if val and val.strip() != "" else None

        # 2. Crear Registro de Cabecera
        nuevo_ingreso = Ingreso(
            proveedor_id=ingreso_data.proveedor_id,
            empresa_transporte_id=ingreso_data.empresa_transporte_id,
            chofer_id=ingreso_data.chofer_id,
            vehiculo_id=ingreso_data.vehiculo_id,
            modalidad_ingreso=ingreso_data.modalidad_ingreso,
            orden_compra=clean_str(ingreso_data.orden_compra),
            nro_factura=clean_str(ingreso_data.nro_factura),
            nro_remision=clean_str(ingreso_data.nro_remision),
            guia_transporte=clean_str(ingreso_data.guia_transporte),
            despacho=clean_str(ingreso_data.despacho),            
            nro_contenedor=clean_str(ingreso_data.nro_contenedor),
            usuario_ingreso_id=usuario.id
        )
        db.add(nuevo_ingreso)
        db.flush()  # Asigna ID a nuevo_ingreso sin hacer commit final todavía

        # 3. Validar productos y calcular totales
        items_procesados = []
        total_peso = 0.0
        total_vol = 0.0
        for item in ingreso_data.detalles:
            prod = db.query(Producto).filter(Producto.id == item.producto_id).first()
            if not prod:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Producto ID {item.producto_id} no encontrado."
                )

            vol_total = prod.volumen_m3 * item.cantidad
            peso_total = (float(prod.peso_kg) if prod.peso_kg else 0.0) * item.cantidad
            lote = clean_str(item.lote)

            items_procesados.append((item, prod, vol_total, peso_total, lote))
            total_peso += peso_total
            total_vol += float(vol_total)

        # 3b. Validar capacidad de la ubicación destino (cuarentena)
        peso_cap = ub_cuarentena.capacidad_peso_kg
        vol_cap = ub_cuarentena.capacidad_volumen_m3
        peso_limit = peso_cap is not None and float(peso_cap) > 0
        vol_limit = vol_cap is not None and float(vol_cap) > 0
        if peso_limit or vol_limit:
            peso_actual, vol_actual = (
                db.query(
                    func.coalesce(func.sum(Inventario.cantidad * Producto.peso_kg), 0),
                    func.coalesce(func.sum(Inventario.cantidad * Producto.volumen_m3), 0),
                )
                .select_from(Inventario)
                .join(Producto, Inventario.producto_id == Producto.id)
                .filter(Inventario.ubicacion_id == ub_cuarentena.id)
                .one()
            )
            peso_actual = float(peso_actual)
            vol_actual = float(vol_actual)
            if peso_limit and (peso_actual + total_peso) > float(peso_cap):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Excede la capacidad de peso de la ubicación destino ({ub_cuarentena.codigo_ubicacion or 'CUARENTENA'}). "
                           f"Disponible: {float(peso_cap) - peso_actual:.2f} kg, Requerido: {total_peso:.2f} kg."
                )
            if vol_limit and (vol_actual + total_vol) > float(vol_cap):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Excede la capacidad volumétrica de la ubicación destino ({ub_cuarentena.codigo_ubicacion or 'CUARENTENA'}). "
                           f"Disponible: {float(vol_cap) - vol_actual:.4f} m³, Requerido: {total_vol:.4f} m³."
                )

        # 4. Iterar Detalles: insertar y impactar inventario
        for item, prod, vol_total, peso_total, lote in items_procesados:
            # A. Insertar Detalle de Ingreso
            detalle = IngresoDetalle(
                ingreso_id=nuevo_ingreso.id,
                producto_id=item.producto_id,
                cantidad=item.cantidad,
                lote=lote,
                volumen_total_m3=vol_total,
                peso_total_kg=peso_total
            )
            db.add(detalle)

            # B. Impactar en Inventario (CUARENTENA)
            stock_existente = db.query(Inventario).filter(
                Inventario.producto_id == item.producto_id,
                Inventario.ubicacion_id == ub_cuarentena.id,
                Inventario.lote.is_(lote) if lote is None else Inventario.lote == lote
            ).first()

            if stock_existente:
                stock_existente.cantidad += item.cantidad
            else:
                nuevo_stock = Inventario(
                    producto_id=item.producto_id,
                    ubicacion_id=ub_cuarentena.id,
                    lote=lote,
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
    modalidad_ingreso=None,
    nro_factura=None,
    nro_remision=None,
    despacho=None,
    codigo=None,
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
            Ingreso.modalidad_ingreso,
            Ingreso.orden_compra,
            Ingreso.guia_transporte,
            Ingreso.despacho,
            Ingreso.nro_contenedor,
            Ingreso.nro_factura,
            Ingreso.nro_remision,
            Producto.codigo,
            Producto.descripcion,
            IngresoDetalle.lote,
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
    if modalidad_ingreso:
        query = query.filter(Ingreso.modalidad_ingreso == modalidad_ingreso)
    if nro_factura:
        query = query.filter(Ingreso.nro_factura.ilike(f"%{nro_factura.strip()}%"))
    if nro_remision:
        query = query.filter(Ingreso.nro_remision.ilike(f"%{nro_remision.strip()}%"))
    if despacho:
        query = query.filter(Ingreso.despacho.ilike(f"%{despacho.strip()}%"))
    if codigo:
        query = query.filter(Producto.codigo.ilike(f"%{codigo.strip()}%"))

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