from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Boolean, DateTime, Date,
    ForeignKey, UniqueConstraint, CheckConstraint, func, Computed
)
from sqlalchemy.orm import relationship
from app.database import Base

# 1. USUARIOS
class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(100), nullable=False)
    apellido = Column(String(100), nullable=False)
    username = Column(String(50), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    rol = Column(String(20), nullable=False, default="usuario")
    activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime, server_default=func.now())

# 2. ENTIDADES Y ROLES
class Entidad(Base):
    __tablename__ = "entidades"

    id = Column(Integer, primary_key=True)
    ruc_ci = Column(String(20), unique=True, nullable=False)
    razon_social_nombre = Column(String(150), nullable=False)
    direccion = Column(Text)
    telefono = Column(String(50))
    email = Column(String(100))
    activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime, server_default=func.now())

    # Relación M:N con Roles
    roles = relationship("RolEntidad", secondary="entidad_roles", back_populates="entidades")

class RolEntidad(Base):
    __tablename__ = "roles_entidad"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(50), unique=True, nullable=False)

    entidades = relationship("Entidad", secondary="entidad_roles", back_populates="roles")

class EntidadRol(Base):
    __tablename__ = "entidad_roles"

    entidad_id = Column(Integer, ForeignKey("entidades.id", ondelete="CASCADE"), primary_key=True)
    rol_id = Column(Integer, ForeignKey("roles_entidad.id", ondelete="CASCADE"), primary_key=True)


# 3. PRODUCTOS
class Producto(Base):
    __tablename__ = "productos"

    id = Column(Integer, primary_key=True)
    proveedor_id = Column(Integer, ForeignKey("entidades.id"), nullable=False)
    codigo = Column(String(50), nullable=False)
    descripcion = Column(Text, nullable=False)
    alto_cm = Column(Numeric(10, 2), nullable=False)
    largo_cm = Column(Numeric(10, 2), nullable=False)
    ancho_cm = Column(Numeric(10, 2), nullable=False)
    volumen_m3 = Column(
        Numeric(14, 6),
        Computed("(alto_cm * largo_cm * ancho_cm) / 1000000.0", persisted=True),
    )
    peso_kg = Column(Numeric(10, 2), nullable=False)
    creado_en = Column(DateTime, server_default=func.now())

    proveedor = relationship("Entidad", foreign_keys=[proveedor_id])

    __table_args__ = (
    UniqueConstraint("codigo", name="uq_producto_codigo"),
)


class Vehiculo(Base):
    __tablename__ = "vehiculos"

    id = Column(Integer, primary_key=True)
    tipo = Column(String(30), nullable=False)
    matricula = Column(String(20), unique=True, nullable=False)
    marca_modelo = Column(String(100), nullable=False)
    capacidad_peso_kg = Column(Numeric(10, 2), nullable=True)
    capacidad_volumen_m3 = Column(Numeric(14, 6), nullable=True)

    __table_args__ = (
        CheckConstraint("tipo IN ('camion', 'furgoneta', 'automovil', 'motocicleta')", name="chk_vehiculo_tipo"),
    )


# 6. UBICACIONES
class Ubicacion(Base):
    __tablename__ = "ubicaciones"

    id = Column(Integer, primary_key=True)
    rack = Column(String(10), nullable=False)
    modulo = Column(Integer, nullable=False)
    nivel = Column(Integer, nullable=False)
    codigo_ubicacion = Column(
        String(30),
        Computed("rack || '-' || modulo::text || '-' || nivel::text", persisted=True),
        unique=True,
    )
    capacidad_peso_kg = Column(Numeric(10, 2), nullable=False)
    capacidad_volumen_m3 = Column(Numeric(14, 6), nullable=False)
    es_cuarentena = Column(Boolean, default=False)


# 7. RECEPCIÓN / INGRESOS
class Ingreso(Base):
    __tablename__ = "ingresos"

    id = Column(Integer, primary_key=True)
    proveedor_id = Column(Integer, ForeignKey("entidades.id"), nullable=False)
    empresa_transporte_id = Column(Integer, ForeignKey("entidades.id"))
    chofer_id = Column(Integer, ForeignKey("entidades.id"))
    vehiculo_id = Column(Integer, ForeignKey("vehiculos.id"))
    modalidad_ingreso = Column(String(50), nullable=False) # 'compra_local' o 'importacion'
    orden_compra = Column(String(50))
    nro_factura = Column(String(50))
    nro_remision = Column(String(50))
    guia_transporte = Column(String(50))
    despacho = Column(String(50))
    nro_contenedor = Column(String(50))
    usuario_ingreso_id = Column(Integer, ForeignKey("usuarios.id"), nullable=False)
    fecha_ingreso = Column(DateTime, server_default=func.now())

    detalles = relationship("IngresoDetalle", back_populates="ingreso", cascade="all, delete")


class IngresoDetalle(Base):
    __tablename__ = "ingreso_detalles"

    id = Column(Integer, primary_key=True)
    ingreso_id = Column(Integer, ForeignKey("ingresos.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("productos.id"), nullable=False)
    cantidad = Column(Integer, nullable=False)
    lote = Column(String(50))
    volumen_total_m3 = Column(Numeric(14, 6), nullable=False)
    peso_total_kg = Column(Numeric(10, 2), nullable=False)

    ingreso = relationship("Ingreso", back_populates="detalles")


# 8. INVENTARIO / STOCK
class Inventario(Base):
    __tablename__ = "inventario"

    id = Column(Integer, primary_key=True)
    producto_id = Column(Integer, ForeignKey("productos.id"), nullable=False)
    ubicacion_id = Column(Integer, ForeignKey("ubicaciones.id"), nullable=False)
    lote = Column(String(50))
    cantidad = Column(Integer, nullable=False)
    fecha_ingreso = Column(DateTime, server_default=func.now())
    producto = relationship("Producto")
    
    __table_args__ = (
        UniqueConstraint("producto_id", "ubicacion_id", "lote", name="uq_prod_ubic_lote"),
        CheckConstraint("cantidad >= 0", name="chk_inventario_cantidad_positiva"),
    )


# 9. PEDIDOS DE EGRESO
class PedidoEgreso(Base):
    __tablename__ = "pedidos_egreso"

    id = Column(Integer, primary_key=True)
    nro_factura = Column(String(50), nullable=False)
    nro_remision = Column(String(50), nullable=False)
    consignatario_id = Column(Integer, ForeignKey("entidades.id"), nullable=False)
    empresa_transporte_id = Column(Integer, ForeignKey("entidades.id"))
    chofer_id = Column(Integer, ForeignKey("entidades.id"))
    vehiculo_id = Column(Integer, ForeignKey("vehiculos.id"))
    fecha_despacho_requerida = Column(Date, nullable=False)
    status = Column(String(20), server_default="pendiente")
    usuario_egreso_id = Column(Integer, ForeignKey("usuarios.id"))
    fecha_creacion = Column(DateTime, server_default=func.now())

    detalles = relationship("PedidoEgresoDetalle", back_populates="pedido_egreso", cascade="all, delete")
    consignatario = relationship("Entidad", foreign_keys=[consignatario_id])
    empresa_transporte = relationship("Entidad", foreign_keys=[empresa_transporte_id])
    chofer = relationship("Entidad", foreign_keys=[chofer_id])
    vehiculo = relationship("Vehiculo", foreign_keys=[vehiculo_id])

    __table_args__ = (
        CheckConstraint("status IN ('pendiente', 'procesado', 'entregado')", name="chk_egreso_status"),
    )


class PedidoEgresoDetalle(Base):
    __tablename__ = "pedido_egreso_detalles"

    id = Column(Integer, primary_key=True)
    pedido_egreso_id = Column(Integer, ForeignKey("pedidos_egreso.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("productos.id"), nullable=False)
    cantidad = Column(Integer, nullable=False)
    volumen_total_m3 = Column(Numeric(14, 6), nullable=False)
    peso_total_kg = Column(Numeric(10, 2), nullable=False)

    pedido_egreso = relationship("PedidoEgreso", back_populates="detalles")
    producto = relationship("Producto")
    asignaciones = relationship("PedidoEgresoAsignacion", cascade="all, delete-orphan")

class PedidoEgresoAsignacion(Base):
    __tablename__ = "pedido_egreso_asignaciones"

    id = Column(Integer, primary_key=True)
    detalle_id = Column(Integer, ForeignKey("pedido_egreso_detalles.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("productos.id"), nullable=False)
    ubicacion_id = Column(Integer, ForeignKey("ubicaciones.id"), nullable=False)
    lote = Column(String(50))
    cantidad = Column(Integer, nullable=False)