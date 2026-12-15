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
    Valida:
    1. Que el producto pertenezca al proveedor seleccionado.
    2. Existencia y suficiencia de stock en la ubicación de origen.
    3. Existencia de la ubicación de destino.
    Sin validaciones de capacidad (peso/volumen).
    """
    try:
        # 1. Validar que el producto exista y pertenezca al proveedor seleccionado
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

        # 2. Validar que la ubicación de origen y el stock existan
        stock_origen = db.query(Inventario).filter(
            Inventario.ubicacion_id == transferencia.ubicacion_origen_id,
            Inventario.producto_id == transferencia.producto_id
        ).first()

        if not stock_origen or stock_origen.cantidad < transferencia.cantidad:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Stock insuficiente en la ubicación de origen. Disponible: {stock_origen.cantidad if stock_origen else 0}"
            )

        # 3. Validar que la ubicación de destino exista
        ub_destino = db.query(Ubicacion).filter(Ubicacion.id == transferencia.ubicacion_destino_id).first()
        if not ub_destino:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La ubicación de destino especificada no existe."
            )

        # 4. Obtener el producto para reportar código y descripción
        producto_desc = f"{producto.codigo} - {producto.descripcion}"

        # 5. Operación en Ubicación de Origen: Restar stock
        stock_origen.cantidad -= transferencia.cantidad
        if stock_origen.cantidad == 0:
            db.delete(stock_origen)

        # 6. Operación en Ubicación de Destino: Sumar o crear registro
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