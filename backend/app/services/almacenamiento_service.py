from fastapi import HTTPException, status
from pydantic import ValidationError
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.models import Entidad, Inventario, Producto, Ubicacion
from app.schemas.schemas import (
    TransferenciaBulkItem,
    TransferenciaBulkRechazo,
    TransferenciaBulkRequest,
    TransferenciaBulkResponse,
    TransferenciaStockRequest,
)
from app.services import capacidad_service


_CAMPOS_BULK = {
    "ubicacion_origen_id": "Ubicación de origen",
    "ubicacion_destino_id": "Ubicación de destino",
    "proveedor_id": "Proveedor",
    "codigo": "Código",
    "cantidad": "Cantidad",
}


def _motivo_validacion_bulk(exc: ValidationError) -> str:
    error = exc.errors()[0]
    loc = error.get("loc") or ()
    campo = str(loc[-1]) if loc else ""
    nombre = _CAMPOS_BULK.get(campo, campo or "Transferencia")
    tipo = error.get("type")

    if tipo == "missing":
        detalle = "es obligatorio"
    elif tipo in ("string_too_short", "too_short"):
        detalle = "no puede estar vacío"
    elif tipo == "string_too_long":
        detalle = "supera los 50 caracteres"
    elif tipo == "greater_than":
        detalle = "debe ser mayor que 0"
    elif tipo in ("int_parsing", "int_type", "int_from_float", "float_parsing", "float_type"):
        detalle = "debe ser un número entero válido"
    elif tipo == "string_type":
        detalle = "debe ser texto"
    elif tipo == "value_error":
        detalle = (error.get("msg") or "valor inválido").replace("Value error, ", "")
    else:
        detalle = error.get("msg") or "valor inválido"

    return f"{nombre}: {detalle}"


def _entero_opcional(valor) -> int | None:
    try:
        if valor is None or str(valor).strip() == "":
            return None
        return int(valor)
    except (TypeError, ValueError):
        return None


def _rechazo(fila: int, item, motivo: str) -> TransferenciaBulkRechazo:
    datos = item if isinstance(item, dict) else {}
    return TransferenciaBulkRechazo(
        fila=fila,
        ubicacion_origen_id=_entero_opcional(datos.get("ubicacion_origen_id")),
        ubicacion_destino_id=_entero_opcional(datos.get("ubicacion_destino_id")),
        proveedor_id=_entero_opcional(datos.get("proveedor_id")),
        codigo=str(datos.get("codigo") or "").strip(),
        cantidad=_entero_opcional(datos.get("cantidad")),
        motivo=motivo,
    )


def _aplicar_transferencia_stock(
    transferencia: TransferenciaStockRequest,
    db: Session
) -> str:
    if transferencia.ubicacion_origen_id == transferencia.ubicacion_destino_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La ubicación de destino debe ser diferente a la de origen."
        )

    producto = db.query(Producto).filter(Producto.id == transferencia.producto_id).first()
    if not producto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto especificado no existe."
        )
    if producto.proveedor_id != transferencia.proveedor_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El producto no pertenece al proveedor seleccionado."
        )

    stock_origen = (
        db.query(Inventario)
        .filter(
            Inventario.ubicacion_id == transferencia.ubicacion_origen_id,
            Inventario.producto_id == transferencia.producto_id
        )
        .with_for_update()
        .first()
    )

    if not stock_origen or stock_origen.cantidad < transferencia.cantidad:
        disponible = stock_origen.cantidad if stock_origen else 0
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Stock insuficiente en la ubicación de origen. Disponible: {disponible}"
        )

    ub_destino = (
        db.query(Ubicacion)
        .filter(Ubicacion.id == transferencia.ubicacion_destino_id)
        .with_for_update()
        .first()
    )
    if not ub_destino:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La ubicación de destino especificada no existe."
        )

    necesario_m3 = (producto.volumen_m3 or 0) * transferencia.cantidad
    necesario_kg = (producto.peso_kg or 0) * transferencia.cantidad
    capacidad_service.validar_capacidad_ubicacion(
        db, ub_destino, necesario_m3, necesario_kg
    )

    producto_desc = f"{producto.codigo} - {producto.descripcion}"

    stock_origen.cantidad -= transferencia.cantidad
    if stock_origen.cantidad == 0:
        db.delete(stock_origen)

    stock_destino = (
        db.query(Inventario)
        .filter(
            Inventario.ubicacion_id == transferencia.ubicacion_destino_id,
            Inventario.producto_id == transferencia.producto_id
        )
        .with_for_update()
        .first()
    )

    if stock_destino:
        stock_destino.cantidad += transferencia.cantidad
    else:
        db.add(Inventario(
            producto_id=transferencia.producto_id,
            ubicacion_id=transferencia.ubicacion_destino_id,
            cantidad=transferencia.cantidad,
        ))

    return (
        f"Se transfirieron {transferencia.cantidad} unidades del producto {producto_desc} "
        f"exitosamente a la ubicación {ub_destino.codigo_ubicacion or ub_destino.rack}."
    )


def ejecutar_transferencia_stock(
    transferencia: TransferenciaStockRequest,
    db: Session
) -> dict:
    try:
        message = _aplicar_transferencia_stock(transferencia, db)
        db.commit()
        return {"status": "success", "message": message}
    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error transaccional al realizar la transferencia: {str(e)}"
        )


def _cargar_contexto_bulk(datos: list[TransferenciaBulkItem], db: Session):
    ubicacion_ids = sorted({
        ubicacion_id
        for item in datos
        for ubicacion_id in (item.ubicacion_origen_id, item.ubicacion_destino_id)
    })
    proveedor_ids = sorted({item.proveedor_id for item in datos})
    codigos = sorted({item.codigo.strip().lower() for item in datos})

    ubicaciones = {
        ubicacion.id: ubicacion
        for ubicacion in db.query(Ubicacion).filter(Ubicacion.id.in_(ubicacion_ids)).all()
    } if ubicacion_ids else {}

    proveedores = {
        proveedor.id: proveedor
        for proveedor in (
            db.query(Entidad)
            .options(selectinload(Entidad.roles))
            .filter(Entidad.id.in_(proveedor_ids))
            .all()
        )
    } if proveedor_ids else {}

    productos_por_clave: dict[tuple[int, str], list[Producto]] = {}
    if proveedor_ids and codigos:
        productos = (
            db.query(Producto)
            .filter(
                Producto.proveedor_id.in_(proveedor_ids),
                func.lower(Producto.codigo).in_(codigos),
            )
            .all()
        )
        for producto in productos:
            clave = (producto.proveedor_id, (producto.codigo or "").strip().lower())
            productos_por_clave.setdefault(clave, []).append(producto)

    return ubicaciones, proveedores, productos_por_clave


def _resolver_producto_bulk(
    datos: TransferenciaBulkItem,
    ubicaciones: dict,
    proveedores: dict,
    productos_por_clave: dict,
) -> tuple[Producto | None, str]:
    if datos.ubicacion_origen_id not in ubicaciones:
        return None, "La ubicación de origen no existe."
    if datos.ubicacion_destino_id not in ubicaciones:
        return None, "La ubicación de destino no existe."

    proveedor = proveedores.get(datos.proveedor_id)
    if not proveedor:
        return None, "El proveedor no existe."
    if not any((rol.nombre or "").lower() == "proveedor" for rol in proveedor.roles):
        return None, "La entidad seleccionada no tiene rol de proveedor."

    clave = (datos.proveedor_id, datos.codigo.strip().lower())
    coincidencias = productos_por_clave.get(clave, [])
    if not coincidencias:
        return None, f"Código '{datos.codigo}' no encontrado para el proveedor seleccionado."
    if len(coincidencias) > 1:
        return None, f"Código '{datos.codigo}' ambiguo para el proveedor seleccionado."
    return coincidencias[0], ""


def procesar_transferencias_bulk(
    bulk_data: TransferenciaBulkRequest,
    db: Session,
) -> TransferenciaBulkResponse:
    rechazadas: list[TransferenciaBulkRechazo] = []
    validos: list[tuple[int, TransferenciaBulkItem]] = []

    for indice, item in enumerate(bulk_data.items, start=1):
        try:
            datos = TransferenciaBulkItem.model_validate(item)
        except ValidationError as exc:
            rechazadas.append(_rechazo(indice, item, _motivo_validacion_bulk(exc)))
            continue

        if datos.ubicacion_origen_id == datos.ubicacion_destino_id:
            rechazadas.append(_rechazo(
                indice,
                item,
                "La ubicación de destino debe ser diferente a la de origen."
            ))
            continue

        validos.append((indice, datos))

    if not validos:
        rechazadas.sort(key=lambda rechazo: rechazo.fila)
        return TransferenciaBulkResponse(transferidas=0, rechazadas=rechazadas)

    agrupados: dict[tuple[int, int, int, str], dict] = {}
    for indice, datos in validos:
        clave = (
            datos.ubicacion_origen_id,
            datos.ubicacion_destino_id,
            datos.proveedor_id,
            datos.codigo.strip().lower(),
        )
        if clave in agrupados:
            agrupados[clave]["cantidad"] += datos.cantidad
        else:
            agrupados[clave] = {
                "fila": indice,
                "datos": datos,
                "cantidad": datos.cantidad,
            }

    grupos = list(agrupados.values())
    datos_para_contexto = [
        TransferenciaBulkItem(
            ubicacion_origen_id=grupo["datos"].ubicacion_origen_id,
            ubicacion_destino_id=grupo["datos"].ubicacion_destino_id,
            proveedor_id=grupo["datos"].proveedor_id,
            codigo=grupo["datos"].codigo,
            cantidad=grupo["cantidad"],
        )
        for grupo in grupos
    ]
    ubicaciones, proveedores, productos_por_clave = _cargar_contexto_bulk(datos_para_contexto, db)

    transferidas = 0
    try:
        for grupo, datos in zip(grupos, datos_para_contexto):
            producto, motivo = _resolver_producto_bulk(
                datos,
                ubicaciones,
                proveedores,
                productos_por_clave,
            )
            if motivo:
                rechazadas.append(_rechazo(grupo["fila"], datos.model_dump(), motivo))
                continue

            transferencia = TransferenciaStockRequest(
                ubicacion_origen_id=datos.ubicacion_origen_id,
                ubicacion_destino_id=datos.ubicacion_destino_id,
                proveedor_id=datos.proveedor_id,
                producto_id=producto.id,
                cantidad=datos.cantidad,
            )

            try:
                with db.begin_nested():
                    _aplicar_transferencia_stock(transferencia, db)
                transferidas += 1
            except HTTPException as exc:
                rechazadas.append(_rechazo(grupo["fila"], datos.model_dump(), str(exc.detail)))
            except IntegrityError:
                rechazadas.append(_rechazo(
                    grupo["fila"],
                    datos.model_dump(),
                    "No se pudo aplicar la transferencia por un conflicto de stock."
                ))

        db.commit()
    except Exception:
        db.rollback()
        raise

    rechazadas.sort(key=lambda rechazo: rechazo.fila)
    return TransferenciaBulkResponse(transferidas=transferidas, rechazadas=rechazadas)
