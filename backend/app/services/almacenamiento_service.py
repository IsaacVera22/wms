from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, status

from app.models.models import Inventario, Ubicacion, Producto
from app.schemas.schemas import TransferenciaStockRequest


def ejecutar_transferencia_stock(
    transferencia: TransferenciaStockRequest,
    db: Session
) -> dict:
    """
    Realiza una transferencia de stock entre dos ubicaciones (origen -> destino).
    Aplica las siguientes validaciones ACID:
    1. Existencia y suficiencia de stock en la ubicación de origen.
    2. Existencia de la ubicación de destino.
    3. Validación estricta de Capacidad de Peso (kg) y Volumen (m3) disponible en destino.
    4. Descuento en origen e incremento/creación en destino.
    """
    try:
        # 1. Validar que la ubicación de origen y el stock existan
        stock_origen = db.query(Inventario).filter(
            Inventario.ubicacion_id == transferencia.ubicacion_origen_id,
            Inventario.producto_id == transferencia.producto_id,
            Inventario.lote == transferencia.lote
        ).first()

        if not stock_origen or stock_origen.cantidad < transferencia.cantidad:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Stock insuficiente en la ubicación de origen. Disponible: {stock_origen.cantidad if stock_origen else 0}"
            )

        # 2. Validar que la ubicación de destino exista
        ub_destino = db.query(Ubicacion).filter(Ubicacion.id == transferencia.ubicacion_destino_id).first()
        if not ub_destino:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La ubicación de destino especificada no existe."
            )

        # 3. Obtener especificaciones físicas del producto a mover
        producto = db.query(Producto).filter(Producto.id == transferencia.producto_id).first()
        if not producto:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El producto especificado no existe."
            )

        # Calcular peso y volumen a transferir
        volumen_a_mover = float(producto.volumen_m3) * transferencia.cantidad
        peso_a_mover = float(producto.peso_kg) * transferencia.cantidad

        # Validación independiente de peso y volumen (cuarentena omite restricciones)
        peso_cap = ub_destino.capacidad_peso_kg
        vol_cap = ub_destino.capacidad_volumen_m3
        peso_limit = (not ub_destino.es_cuarentena) and peso_cap is not None and float(peso_cap) > 0
        vol_limit = (not ub_destino.es_cuarentena) and vol_cap is not None and float(vol_cap) > 0

        if peso_limit or vol_limit:
            # A. Calcular ocupación actual de la ubicación destino
            peso_actual_destino, volumen_actual_destino = (
                db.query(
                    func.coalesce(func.sum(Inventario.cantidad * Producto.peso_kg), 0),
                    func.coalesce(func.sum(Inventario.cantidad * Producto.volumen_m3), 0),
                )
                .select_from(Inventario)
                .join(Producto, Inventario.producto_id == Producto.id)
                .filter(Inventario.ubicacion_id == ub_destino.id)
                .one()
            )
            peso_actual_destino = float(peso_actual_destino)
            volumen_actual_destino = float(volumen_actual_destino)

            # B. Validar capacidad de peso disponible
            if peso_limit and (peso_actual_destino + peso_a_mover) > float(peso_cap):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Excede la capacidad de peso de la ubicación destino ({ub_destino.codigo_ubicacion}). "
                           f"Disponible: {float(peso_cap) - peso_actual_destino:.2f} kg, "
                           f"Requerido: {peso_a_mover:.2f} kg."
                )

            # C. Validar capacidad de volumen disponible
            if vol_limit and (volumen_actual_destino + volumen_a_mover) > float(vol_cap):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Excede la capacidad volumétrica de la ubicación destino ({ub_destino.codigo_ubicacion}). "
                           f"Disponible: {float(vol_cap) - volumen_actual_destino:.4f} m³, "
                           f"Requerido: {volumen_a_mover:.4f} m³."
                )

        # 4. Operación en Ubicación de Origen: Restar stock
        stock_origen.cantidad -= transferencia.cantidad
        if stock_origen.cantidad == 0:
            db.delete(stock_origen)

        # 5. Operación en Ubicación de Destino: Sumar o crear registro
        stock_destino = db.query(Inventario).filter(
            Inventario.ubicacion_id == transferencia.ubicacion_destino_id,
            Inventario.producto_id == transferencia.producto_id,
            Inventario.lote == transferencia.lote
        ).first()

        if stock_destino:
            stock_destino.cantidad += transferencia.cantidad
        else:
            nuevo_stock_destino = Inventario(
                producto_id=transferencia.producto_id,
                ubicacion_id=transferencia.ubicacion_destino_id,
                lote=transferencia.lote,
                cantidad=transferencia.cantidad
            )
            db.add(nuevo_stock_destino)

        db.commit()

        return {
            "status": "success",
            "message": f"Se transfirieron {transferencia.cantidad} unidades del producto ID {transferencia.producto_id} "
                       f"exitosamente a la ubicación {ub_destino.codigo_ubicacion or ub_destino.rack}."
        }

    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error transaccional al realizar la transferencia: {str(e)}"
        )