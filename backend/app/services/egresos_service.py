from collections import defaultdict
from decimal import Decimal

from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, select
from fastapi import HTTPException, status
from app.models.models import PedidoEgreso, PedidoEgresoDetalle, PedidoEgresoAsignacion, Inventario, Producto, Ubicacion, Usuario, Vehiculo, Entidad
from app.schemas.schemas import PedidoEgresoCreate, PedidoEgresoUpdate
from app.services import capacidad_service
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


def _leer_devolucion_item(item) -> tuple[int, int, int]:
    if isinstance(item, dict):
        return int(item.get("producto_id")), int(item.get("ubicacion_id")), int(item.get("cantidad"))
    return int(item.producto_id), int(item.ubicacion_id), int(item.cantidad)


def _agregar_inventario(db: Session, producto_id: int, ubicacion_id: int, cantidad: int):
    fila = (
        db.query(Inventario)
        .filter(
            Inventario.producto_id == producto_id,
            Inventario.ubicacion_id == ubicacion_id,
        )
        .with_for_update()
        .first()
    )
    if fila:
        fila.cantidad += cantidad
    else:
        db.add(Inventario(producto_id=producto_id, ubicacion_id=ubicacion_id, cantidad=cantidad))


def _planificar_consumos(detalles_cantidades, db: Session) -> list[dict]:
    consumos = []
    for detalle, cantidad in detalles_cantidades:
        if not cantidad or cantidad <= 0:
            continue
        restante = int(cantidad)
        for asignacion in reversed(list(detalle.asignaciones)):
            if restante <= 0:
                break
            if asignacion.cantidad <= 0:
                continue
            tomar = min(int(asignacion.cantidad), restante)
            consumos.append({
                "detalle": detalle,
                "asignacion": asignacion,
                "producto_id": asignacion.producto_id,
                "ubicacion_origen_id": asignacion.ubicacion_id,
                "cantidad": tomar,
            })
            restante -= tomar
        if restante > 0:
            prod = getattr(detalle, "producto", None)
            nombre = f"{prod.codigo} - {prod.descripcion}" if prod else f"detalle ID {detalle.id}"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No hay asignaciones suficientes para devolver {cantidad} unidades de {nombre}.",
            )
    return consumos


def _aplicar_consumos(consumos: list[dict]):
    for consumo in consumos:
        asignacion = consumo["asignacion"]
        detalle = consumo["detalle"]
        asignacion.cantidad -= consumo["cantidad"]
        if asignacion.cantidad <= 0:
            if asignacion in detalle.asignaciones:
                detalle.asignaciones.remove(asignacion)


def _devolver_detalles(detalles_cantidades, db: Session, devoluciones=None):
    """Valida capacidad y devuelve stock de una o varias detalles.

    Si la ubicacion original no tiene capacidad, exige un plan que puede repartir
    la devolucion entre varias ubicaciones (incluida Cuarentena).
    """
    consumos = _planificar_consumos(detalles_cantidades, db)
    if not consumos:
        return

    producto_ids = sorted({c["producto_id"] for c in consumos})
    productos = {
        p.id: p
        for p in db.query(Producto).filter(Producto.id.in_(producto_ids)).all()
    }
    ubicaciones = (
        db.query(Ubicacion)
        .order_by(Ubicacion.rack, Ubicacion.modulo, Ubicacion.nivel, Ubicacion.id)
        .all()
    )
    ubicaciones_por_id = {u.id: u for u in ubicaciones}

    ocupaciones = capacidad_service.obtener_ocupaciones(db)
    base_m3 = {}
    base_kg = {}
    for ubicacion in ubicaciones:
        datos = ocupaciones.get(ubicacion.id, {"m3": Decimal("0"), "kg": Decimal("0")})
        base_m3[ubicacion.id] = max(Decimal(str(datos["m3"])), Decimal("0"))
        base_kg[ubicacion.id] = max(Decimal(str(datos["kg"])), Decimal("0"))

    release_by_product = defaultdict(int)
    release_origin = defaultdict(int)
    items_agg = {}
    for consumo in consumos:
        pid = consumo["producto_id"]
        loc = consumo["ubicacion_origen_id"]
        qty = consumo["cantidad"]
        if pid not in productos:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Producto ID {pid} no encontrado.",
            )
        release_by_product[pid] += qty
        release_origin[(pid, loc)] += qty
        item = items_agg.setdefault(pid, {"cantidad": 0, "origenes": defaultdict(int)})
        item["cantidad"] += qty
        item["origenes"][loc] += qty

    # La reserva pendiente deja de contar como ocupacion antes de ubicar la devolucion.
    for (pid, loc), qty in release_origin.items():
        prod = productos[pid]
        base_m3[loc] = max(
            base_m3.get(loc, Decimal("0")) - Decimal(str(prod.volumen_m3 or 0)) * qty,
            Decimal("0"),
        )
        base_kg[loc] = max(
            base_kg.get(loc, Decimal("0")) - Decimal(str(prod.peso_kg or 0)) * qty,
            Decimal("0"),
        )

    def construir_items():
        resultado = []
        for pid, data in items_agg.items():
            prod = productos[pid]
            origenes = []
            for loc_id, qty in sorted(data["origenes"].items()):
                ub = ubicaciones_por_id.get(loc_id)
                origenes.append({
                    "ubicacion_id": loc_id,
                    "codigo_ubicacion": ub.codigo_ubicacion if ub else None,
                    "cantidad": int(qty),
                })
            resultado.append({
                "producto_id": pid,
                "codigo": prod.codigo,
                "descripcion": prod.descripcion,
                "cantidad": int(data["cantidad"]),
                "volumen_total_m3": float(round(Decimal(str(prod.volumen_m3 or 0)) * data["cantidad"], 6)),
                "peso_total_kg": float(round(Decimal(str(prod.peso_kg or 0)) * data["cantidad"], 2)),
                "origenes": origenes,
            })
        return resultado

    def construir_ubicaciones():
        return [
            capacidad_service.construir_capacidad_out(
                ubicacion,
                base_m3.get(ubicacion.id, Decimal("0")),
                base_kg.get(ubicacion.id, Decimal("0")),
            )
            for ubicacion in ubicaciones
        ]

    def conflicto(mensaje: str):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "devolucion_requerida",
                "mensaje": mensaje,
                "items": construir_items(),
                "ubicaciones": construir_ubicaciones(),
            },
        )

    allocations = []
    if devoluciones:
        plan_total = defaultdict(int)
        for item in devoluciones:
            try:
                pid, loc, qty = _leer_devolucion_item(item)
            except (TypeError, ValueError):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "devolucion_invalida",
                        "mensaje": "El plan de devolución contiene datos inválidos.",
                    },
                )
            if qty <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "devolucion_invalida",
                        "mensaje": "Las cantidades del plan de devolución deben ser mayores que 0.",
                    },
                )
            if pid not in release_by_product:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "devolucion_invalida",
                        "mensaje": f"El producto ID {pid} no forma parte del stock a devolver.",
                    },
                )
            if loc not in ubicaciones_por_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "devolucion_invalida",
                        "mensaje": f"La ubicación destino ID {loc} no existe.",
                    },
                )
            plan_total[pid] += qty
            allocations.append((pid, loc, qty))

        errores = []
        for pid, qty in release_by_product.items():
            entregado = plan_total.get(pid, 0)
            if entregado != qty:
                prod = productos[pid]
                errores.append(
                    f"{prod.codigo}: se deben devolver {qty} unidades y el plan indica {entregado}"
                )
        for pid in plan_total:
            if pid not in release_by_product:
                errores.append(f"Producto ID {pid}: no forma parte de la devolución")
        if errores:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "devolucion_invalida",
                    "mensaje": "El plan de devolución no coincide con las cantidades a devolver. "
                    + ". ".join(errores),
                },
            )
    else:
        for consumo in consumos:
            allocations.append((
                consumo["producto_id"],
                consumo["ubicacion_origen_id"],
                consumo["cantidad"],
            ))

    alloc_by_loc = defaultdict(lambda: [Decimal("0"), Decimal("0")])
    for pid, loc, qty in allocations:
        prod = productos[pid]
        alloc_by_loc[loc][0] += Decimal(str(prod.volumen_m3 or 0)) * qty
        alloc_by_loc[loc][1] += Decimal(str(prod.peso_kg or 0)) * qty

    mensajes = []
    for loc, (add_m3, add_kg) in alloc_by_loc.items():
        ub = ubicaciones_por_id.get(loc)
        if not ub:
            continue
        capacidad_m3 = Decimal(str(ub.capacidad_m3))
        capacidad_kg = Decimal(str(ub.capacidad_kg))
        disponible_m3 = max(capacidad_m3 - base_m3.get(loc, Decimal("0")), Decimal("0"))
        disponible_kg = max(capacidad_kg - base_kg.get(loc, Decimal("0")), Decimal("0"))
        mensaje = capacidad_service.mensaje_exceso_capacidad(
            ub.codigo_ubicacion, add_m3, add_kg, disponible_m3, disponible_kg
        )
        if mensaje:
            mensajes.append(mensaje)
    if mensajes:
        prefijo = (
            "No se puede confirmar la devolución. "
            if devoluciones
            else "No se puede devolver el stock a las ubicaciones originales. "
        )
        conflicto(prefijo + " ".join(mensajes))

    _aplicar_consumos(consumos)

    alloc_qty = defaultdict(int)
    for pid, loc, qty in allocations:
        alloc_qty[(pid, loc)] += qty
    for (pid, loc), qty in alloc_qty.items():
        _agregar_inventario(db, pid, loc, qty)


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
            nro_factura=pedido_data.nro_factura or '',
            nro_remision=pedido_data.nro_remision or '',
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
        devoluciones = data_dict.pop('devoluciones', None)

        fecha_despacho = data_dict.get('fecha_despacho_requerida')
        if fecha_despacho is not None and fecha_despacho < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La fecha de despacho requerida no puede ser anterior a la fecha actual."
            )

        # Actualizar campos simples
        for key, value in data_dict.items():
            if key in ('nro_factura', 'nro_remision') and value is None:
                value = ''
            setattr(pedido, key, value)

        # Actualizar detalles si fueron enviados
        if detalles_data is not None and pedido_data.detalles is not None:
            # Devolver el stock de los detalles anteriores y borrarlos
            detalles_anteriores = list(pedido.detalles)
            _devolver_detalles(
                [(det, det.cantidad) for det in detalles_anteriores],
                db,
                devoluciones,
            )
            for det in detalles_anteriores:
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


def eliminar_pedido_egreso(pedido_id: int, db: Session, devoluciones=None):
    pedido = db.query(PedidoEgreso).filter(PedidoEgreso.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido de egreso no encontrado.")
    if pedido.status != "pendiente":
        raise HTTPException(status_code=400, detail="No se pueden eliminar pedidos en proceso o finalizados.")

    try:
        detalles_anteriores = list(pedido.detalles)
        _devolver_detalles(
            [(det, det.cantidad) for det in detalles_anteriores],
            db,
            devoluciones,
        )
        db.delete(pedido)
        db.commit()
    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al eliminar el pedido: {str(e)}",
        )


def cambiar_status_pedido(
    pedido_id: int,
    nuevo_status: str,
    detalles_preparados: list,
    db: Session,
    devoluciones=None,
) -> PedidoEgreso:
    pedido = db.query(PedidoEgreso).filter(PedidoEgreso.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado.")

    try:
        # Transicion de Pendiente a Procesado
        if nuevo_status == "procesado":
            if pedido.status != "pendiente":
                raise HTTPException(status_code=400, detail="El pedido debe estar en estado 'pendiente' para ser procesado.")

            # Validar y actualizar cantidades preparadas si se suministran
            if detalles_preparados:
                cambios = []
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
                        cambios.append((det, int(cant)))

                _devolver_detalles(
                    [(det, det.cantidad - cant) for det, cant in cambios if det.cantidad - cant > 0],
                    db,
                    devoluciones,
                )

                for det, cant in cambios:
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

        db.commit()
        db.refresh(pedido)
        return pedido
    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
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