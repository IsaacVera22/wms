from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, select
from fastapi import HTTPException, status
from app.models.models import PedidoEgreso, PedidoEgresoDetalle, PedidoEgresoAsignacion, Inventario, Producto, Ubicacion, Usuario, Vehiculo, Entidad
from app.schemas.schemas import PedidoEgresoCreate, PedidoEgresoUpdate
from app.services.inventario_service import stock_disponible_por_producto
import traceback
from datetime import date, datetime, time


def obtener_stock_disponible(producto_id: int, db: Session) -> int:
    return stock_disponible_por_producto(db, [producto_id]).get(producto_id, 0)


def descontar_inventario(producto_id: int, cantidad: int, detalle, db: Session):
    """Descuento de stock FIFO"""
    filas = (
        db.query(Inventario)
        .join(Ubicacion, Ubicacion.id == Inventario.ubicacion_id)
        .filter(Inventario.producto_id == producto_id, Inventario.cantidad > 0)
        .order_by(
            func.coalesce(Ubicacion.es_cuarentena, False).asc(),
            Inventario.fecha_ingreso.asc(),
            Inventario.id.asc()
        )
        .with_for_update(of=Inventario)
        .all()
    )
    restante = cantidad
    for fila in filas:
        if restante <= 0:
            break
        tomar = min(fila.cantidad, restante)
        fila.cantidad -= tomar
        detalle.asignaciones.append(PedidoEgresoAsignacion(
            producto_id=producto_id,
            ubicacion_id=fila.ubicacion_id,
            cantidad=tomar
        ))
        restante -= tomar

    if restante > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Stock insuficiente para el producto ID {producto_id}. Faltan {restante} unidades"
        )


def devolver_inventario(detalle, db: Session, cantidad: int = None):
    """Devuelve stock a su ubicacion de origen. Sin cantidad, devuelve todo."""
    restante = cantidad if cantidad is not None else sum(a.cantidad for a in detalle.asignaciones)
    for a in reversed(list(detalle.asignaciones)):
        if restante <= 0:
            break
        dev = min(a.cantidad, restante)
        fila = db.query(Inventario).filter(
            Inventario.producto_id == a.producto_id,
            Inventario.ubicacion_id == a.ubicacion_id
        ).with_for_update().first()
        if fila:
            fila.cantidad += dev
        else:
            db.add(Inventario(producto_id=a.producto_id, ubicacion_id=a.ubicacion_id, cantidad=dev))
        a.cantidad -= dev
        restante -= dev
        if a.cantidad == 0:
            detalle.asignaciones.remove(a)


def validar_y_calcular_detalles(detalles_data, db: Session):
    cantidades_por_producto = {}
    for item in detalles_data:
        cantidades_por_producto[item.producto_id] = (
            cantidades_por_producto.get(item.producto_id, 0) + item.cantidad
        )

    producto_ids = list(cantidades_por_producto.keys())
    productos = {
        prod.id: prod
        for prod in db.query(Producto).filter(Producto.id.in_(producto_ids)).all()
    }
    stocks = stock_disponible_por_producto(db, producto_ids)

    for producto_id, cantidad_total in cantidades_por_producto.items():
        prod = productos.get(producto_id)
        if not prod:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Código no encontrado para el producto ID {producto_id}."
            )

        stock_actual = stocks.get(producto_id, 0)
        if cantidad_total > stock_actual:
            if stock_actual <= 0:
                detail = (
                    f"Sin existencia para el producto '{prod.codigo} - {prod.descripcion}'."
                )
            else:
                detail = (
                    f"Stock insuficiente para el producto '{prod.codigo} - {prod.descripcion}'. "
                    f"Solicitado: {cantidad_total}, Disponible: {stock_actual}."
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=detail
            )

    detalles_procesados = []
    for item in detalles_data:
        prod = productos[item.producto_id]
        vol_total = prod.volumen_m3 * item.cantidad
        peso_total = round(float(prod.peso_kg or 0) * item.cantidad, 2)

        detalles_procesados.append({
            "producto_id": item.producto_id,
            "cantidad": item.cantidad,
            "volumen_total_m3": vol_total,
            "peso_total_kg": peso_total
        })
    return detalles_procesados


def crear_pedido_egreso(pedido_data: PedidoEgresoCreate, usuario: Usuario, db: Session) -> PedidoEgreso:
    try:
        if pedido_data.fecha_despacho_requerida < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La fecha de despacho requerida no puede ser anterior a la fecha actual."
            )
        detalles_calculados = validar_y_calcular_detalles(pedido_data.detalles, db)

        nuevo_pedido = PedidoEgreso(
            nro_factura=pedido_data.nro_factura,
            nro_remision=pedido_data.nro_remision,
            consignatario_id=pedido_data.consignatario_id,
            empresa_transporte_id=pedido_data.empresa_transporte_id,
            chofer_id=pedido_data.chofer_id,
            vehiculo_id=pedido_data.vehiculo_id,
            fecha_despacho_requerida=pedido_data.fecha_despacho_requerida,
            status="pendiente",
            usuario_egreso_id=usuario.id
        )
        db.add(nuevo_pedido)
        db.flush()

        for d in detalles_calculados:
            detalle = PedidoEgresoDetalle(pedido_egreso_id=nuevo_pedido.id, **d)
            db.add(detalle)
            db.flush()
            descontar_inventario(d["producto_id"], d["cantidad"], detalle, db)

        db.commit()
        db.refresh(nuevo_pedido)
        return nuevo_pedido
    except Exception as e:
        traceback.print_exc()
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al registrar pedido: {str(e)}"
        )


def actualizar_pedido_egreso(pedido_id: int, pedido_data: PedidoEgresoUpdate, db: Session) -> PedidoEgreso:
    pedido = db.query(PedidoEgreso).filter(PedidoEgreso.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado.")

    if pedido.status != "pendiente":
        raise HTTPException(status_code=400, detail="Solo se pueden editar pedidos en estado 'pendiente'.")

    try:
        # Extraer campos modificados
        data_dict = pedido_data.model_dump(exclude_unset=True)
        detalles_data = data_dict.pop('detalles', None)

        fecha_despacho = data_dict.get('fecha_despacho_requerida')
        if fecha_despacho is not None and fecha_despacho < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La fecha de despacho requerida no puede ser anterior a la fecha actual."
            )

        # Actualizar campos simples
        for key, value in data_dict.items():
            setattr(pedido, key, value)

        # Actualizar detalles si fueron enviados
        if detalles_data is not None and pedido_data.detalles is not None:
            # Devolver el stock de los detalles anteriores y borrarlos
            for det in list(pedido.detalles):
                devolver_inventario(det, db)
                db.delete(det)
            db.flush()

            # Recalcular y descontar los nuevos
            detalles_calculados = validar_y_calcular_detalles(pedido_data.detalles, db)
            for d in detalles_calculados:
                nuevo = PedidoEgresoDetalle(pedido_egreso_id=pedido_id, **d)
                db.add(nuevo)
                db.flush()
                descontar_inventario(d["producto_id"], d["cantidad"], nuevo, db)

        db.commit()
        db.refresh(pedido)
        return pedido
    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))


def eliminar_pedido_egreso(pedido_id: int, db: Session):
    pedido = db.query(PedidoEgreso).filter(PedidoEgreso.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido de egreso no encontrado.")
    if pedido.status != "pendiente":
        raise HTTPException(status_code=400, detail="No se pueden eliminar pedidos en proceso o finalizados.")

    for det in pedido.detalles:
        devolver_inventario(det, db)

    db.delete(pedido)
    db.commit()


def cambiar_status_pedido(pedido_id: int, nuevo_status: str, detalles_preparados: list, db: Session) -> PedidoEgreso:
    pedido = db.query(PedidoEgreso).filter(PedidoEgreso.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado.")

    # Transicion de Pendiente a Procesado
    if nuevo_status == "procesado":
        if pedido.status != "pendiente":
            raise HTTPException(status_code=400, detail="El pedido debe estar en estado 'pendiente' para ser procesado.")

        # Validar y actualizar cantidades preparadas si se suministran
        if detalles_preparados:
            for item in detalles_preparados:
                det_id = item.get("id") if isinstance(item, dict) else getattr(item, 'id', None)
                cant = item.get("cantidad") if isinstance(item, dict) else getattr(item, 'cantidad', None)

                det = db.query(PedidoEgresoDetalle).filter(
                    PedidoEgresoDetalle.id == det_id,
                    PedidoEgresoDetalle.pedido_egreso_id == pedido_id
                ).first()

                if det and cant is not None and cant > det.cantidad:
                    raise HTTPException(
                        status_code=400,
                        detail="La cantidad preparaada no puede superar la solicitada."
                    )

                if det and cant is not None and cant != det.cantidad:
                    devolver_inventario(det, db, det.cantidad - cant)

                    if cant == 0:
                        db.delete(det)
                        continue

                    det.cantidad = cant

                    prod = det.producto
                    det.volumen_total_m3 = prod.volumen_m3 * cant
                    det.peso_total_kg = round(float(prod.peso_kg) * cant, 2)

            db.flush()
            quedan = db.query(PedidoEgresoDetalle).filter(
                PedidoEgresoDetalle.pedido_egreso_id == pedido_id
            ).count()
            if quedan == 0:
                db.rollback()
                raise HTTPException(
                    status_code=400,
                    detail="No se preparo ningun item. Si no se va a despachar nada, elimine el pedido."
                )

        pedido.status = "procesado"

    # Transicion de Procesado a Entregado
    elif nuevo_status == "entregado":
        if pedido.status != "procesado":
            raise HTTPException(status_code=400, detail="El pedido debe estar en estado 'procesado' para ser entregado.")

        pedido.status = "entregado"
    else:
        raise HTTPException(status_code=400, detail="Estado no valido.")

    try:
        db.commit()
        db.refresh(pedido)
        return pedido
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al cambiar de estado: {str(e)}")


def obtener_reporte_egresos(
        db: Session,
        creacion_desde=None,
        creacion_hasta=None,
        despacho_desde=None,
        despacho_hasta=None,
        status=None,
        consignatario_id=None,
        proveedor_id=None,
        nro_factura=None,
        nro_remision=None,
        codigo=None,
        page: int = 1,
        page_size: int = 20
):
    ConsignatarioAlias = aliased(Entidad)
    TransporteAlias = aliased(Entidad)
    ChoferAlias = aliased(Entidad)

    query = (
        db.query(
            PedidoEgreso.id.label("pedido_id"),
            PedidoEgreso.fecha_creacion,
            PedidoEgreso.fecha_despacho_requerida,
            PedidoEgreso.status,
            func.concat(Usuario.nombre, ' ', Usuario.apellido).label("usuario_egreso"),
            ConsignatarioAlias.ruc_ci.label("consignatario_ruc"),
            ConsignatarioAlias.razon_social_nombre.label("consignatario_nombre"),
            TransporteAlias.razon_social_nombre.label("empresa_transporte"),
            ChoferAlias.razon_social_nombre.label("chofer"),
            Vehiculo.matricula.label("vehiculo"),
            PedidoEgreso.nro_factura,
            PedidoEgreso.nro_remision,
            Producto.codigo,
            Producto.descripcion,
            PedidoEgresoDetalle.cantidad,
            PedidoEgresoDetalle.volumen_total_m3,
            PedidoEgresoDetalle.peso_total_kg
        )
        .join(PedidoEgresoDetalle, PedidoEgresoDetalle.pedido_egreso_id == PedidoEgreso.id)
        .join(Producto, PedidoEgresoDetalle.producto_id == Producto.id)
        .join(ConsignatarioAlias, PedidoEgreso.consignatario_id == ConsignatarioAlias.id)
        .outerjoin(Usuario, PedidoEgreso.usuario_egreso_id == Usuario.id)
        .outerjoin(TransporteAlias, PedidoEgreso.empresa_transporte_id == TransporteAlias.id)
        .outerjoin(ChoferAlias, PedidoEgreso.chofer_id == ChoferAlias.id)
        .outerjoin(Vehiculo, PedidoEgreso.vehiculo_id == Vehiculo.id)
    )

    if creacion_desde:
        query = query.filter(PedidoEgreso.fecha_creacion >= datetime.combine(creacion_desde, time.min))
    if creacion_hasta:
        query = query.filter(PedidoEgreso.fecha_creacion <= datetime.combine(creacion_hasta, time.max))
    if despacho_desde:
        query = query.filter(PedidoEgreso.fecha_despacho_requerida >= despacho_desde)
    if despacho_hasta:
        query = query.filter(PedidoEgreso.fecha_despacho_requerida <= despacho_hasta)
    if status:
        query = query.filter(PedidoEgreso.status == status)
    if consignatario_id:
        query = query.filter(PedidoEgreso.consignatario_id == consignatario_id)
    if proveedor_id:
        query = query.filter(Producto.proveedor_id == proveedor_id)
    if nro_factura:
        query = query.filter(PedidoEgreso.nro_factura.ilike(f"%{nro_factura.strip()}%"))
    if nro_remision:
        query = query.filter(PedidoEgreso.nro_remision.ilike(f"%{nro_remision.strip()}%"))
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
        PedidoEgreso.fecha_creacion.desc(), PedidoEgreso.id.desc(), PedidoEgresoDetalle.id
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