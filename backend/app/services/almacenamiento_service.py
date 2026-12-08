from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import Inventario, Producto, Ubicacion
from app.schemas.schemas import TransferenciaStockRequest


def ejecutar_transferencia_stock(
    transferencia: TransferenciaStockRequest,
    db: Session
) -> dict:
    """
    Realiza una transferencia de stock entre dos ubicaciones (origen -> destino).
    Valida únicamente:
    1. Existencia y suficiencia de stock en la ubicación de origen.
    2. Existencia de la ubicación de destino.
    Sin validaciones de capacidad (peso/volumen).
    """
    try:
        # 1. Validar que la ubicación de origen y el stock existan
        stock_origen = db.query(Inventario).filter(
            Inventario.ubicacion_id == transferencia.ubicacion_origen_id,
            Inventario.producto_id == transferencia.producto_id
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

        # 3. Obtener el producto para reportar código y descripción
        producto = db.query(Producto).filter(Producto.id == transferencia.producto_id).first()
        producto_desc = f"{producto.codigo} - {producto.descripcion}" if producto else f"ID {transferencia.producto_id}"

        # 4. Operación en Ubicación de Origen: Restar stock
        stock_origen.cantidad -= transferencia.cantidad
        if stock_origen.cantidad == 0:
            db.delete(stock_origen)

        # 5. Operación en Ubicación de Destino: Sumar o crear registro
        stock_destino = db.query(Inventario).filter(
            Inventario.ubicacion_id == transferencia.ubicacion_destino_id,
            Inventario.producto_id == transferencia.producto_id
        ).first()

        if stock_destino:
            stock_destino.cantidad += transferencia.cantidad
        else:
            nuevo_stock_destino = Inventario(
                producto_id=transferencia.producto_id,
                ubicacion_id=transferencia.ubicacion_destino_id,
                cantidad=transferencia.cantidad
            )
            db.add(nuevo_stock_destino)

        db.commit()

        return {
            "status": "success",
            "message": f"Se transfirieron {transferencia.cantidad} unidades del producto {producto_desc} "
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