from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator, field_validator
from typing import Optional, List, Literal, Generic, TypeVar, Dict, Any
from datetime import datetime, date

from app.core.config import MAX_ITEMS_POR_DOCUMENTO

# ---------------------------------------------------------
# USUARIOS
# ---------------------------------------------------------
class UsuarioBase(BaseModel):
    nombre: str
    apellido: str
    username: str
    rol: Literal['admin', 'usuario'] = 'usuario'
    activo: Optional[bool] = True

class UsuarioCreate(UsuarioBase):
    password: str
    confirm_password: Optional[str] = None

    @model_validator(mode='after')
    def verificar_passwords_coinciden(self):
        if self.confirm_password and self.password != self.confirm_password:
            raise ValueError("Las contraseñas no coinciden.")
        return self

class UsuarioUpdate(BaseModel):
    nombre: Optional[str] = None
    apellido: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    rol: Optional[Literal['admin', 'usuario']] = None
    activo: Optional[bool] = None

class UsuarioOut(UsuarioBase):
    id: int
    creado_en: datetime
    model_config = ConfigDict(from_attributes=True)

class UsuarioPage(BaseModel):
    items: List[UsuarioOut]
    total: int
    page: int
    page_size: int

T = TypeVar("T")

class Page(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int

class ReporteTotales(BaseModel):
    cantidad: int
    volumen: float
    peso: float

class ReportePage(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int
    totales: ReporteTotales

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UsuarioOut


# ---------------------------------------------------------
# ENTIDADES Y ROLES (Unificado)
# ---------------------------------------------------------
class RolEntidadOut(BaseModel):
    id: int
    nombre: str
    model_config = ConfigDict(from_attributes=True)

class EntidadBase(BaseModel):
    ruc_ci: str = Field(..., min_length=1, description="RUC o CI obligatorio")
    razon_social_nombre: str = Field(..., min_length=1, description="Razon Social o Nombre obligatoria")
    direccion: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[EmailStr] = None
    activo: bool

    @field_validator('ruc_ci', 'razon_social_nombre')
    @classmethod
    def validar_no_vacio(cls, v: str) -> str:
        string_limpio = v.strip()
        if not string_limpio:
            raise ValueError("El campo no puede estar vacio ni contener solo espacios.")
        return string_limpio

class EntidadCreate(EntidadBase):
    roles: List[str] = Field(..., min_length=1, description="Debe seleccionar al menos un rol")

class EntidadOut(EntidadBase):
    id: int
    creado_en: datetime
    roles: List[RolEntidadOut] = []
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# PRODUCTOS
# ---------------------------------------------------------
class ProductoBase(BaseModel):
    proveedor_id: int = Field(..., description="Proveedor al que pertenece el producto")
    codigo: str = Field(..., min_length=1, description="Codigo SKU del producto")
    descripcion: str = Field(..., min_length=1, description="Descripcion del producto")
    alto_cm: float = Field(..., gt=0, description="Alto en cm (> 0)")
    largo_cm: float = Field(..., gt=0, description="Largo en cm (> 0)")
    ancho_cm: float = Field(..., gt=0, description="Ancho en cm (> 0)")
    peso_kg: float = Field(..., gt=0, description="Peso en kg (> 0)")

    @field_validator('codigo', 'descripcion')
    @classmethod
    def validar_no_vacio(cls, v: str) -> str:
        string_limpio = v.strip()
        if not string_limpio:
            raise ValueError("El campo no puede estar vacio ni contener solo espacios.")
        return string_limpio

class ProductoCreate(ProductoBase):
    pass

class ProductoOut(ProductoBase):
    id: int
    volumen_m3: float
    creado_en: datetime
    proveedor: Optional[EntidadOut] = None
    model_config = ConfigDict(from_attributes=True)

class ProductosLookupRequest(BaseModel):
    codigos: List[str] = Field(..., min_length=1, max_length=MAX_ITEMS_POR_DOCUMENTO)
    incluir_stock: bool = False
    proveedor_id: Optional[int] = None

class ProductoLookupItem(BaseModel):
    codigo: str
    encontrado: bool
    producto_id: Optional[int] = None
    descripcion: Optional[str] = None
    volumen_m3: Optional[float] = None
    peso_kg: Optional[float] = None
    proveedor_id: Optional[int] = None
    stock_disponible: Optional[int] = None
    ambiguo: bool = False

class ProductoBulkItem(BaseModel):
    codigo: str = Field(..., min_length=1, max_length=50, description="Codigo SKU del producto")
    descripcion: str = Field(..., min_length=1, description="Descripcion del producto")
    alto_cm: float = Field(..., gt=0, lt=100000000, description="Alto en cm (> 0)")
    largo_cm: float = Field(..., gt=0, lt=100000000, description="Largo en cm (> 0)")
    ancho_cm: float = Field(..., gt=0, lt=100000000, description="Ancho en cm (> 0)")
    peso_kg: float = Field(..., gt=0, lt=100000000, description="Peso en kg (> 0)")

    @field_validator('codigo', 'descripcion')
    @classmethod
    def validar_no_vacio(cls, v: str) -> str:
        string_limpio = v.strip()
        if not string_limpio:
            raise ValueError("El campo no puede estar vacio ni contener solo espacios.")
        return string_limpio

class ProductoBulkRequest(BaseModel):
    proveedor_id: int
    items: List[Dict[str, Any]] = Field(..., min_length=1, max_length=100)

class ProductoBulkRechazo(BaseModel):
    fila: int
    codigo: str
    motivo: str

class ProductoBulkResponse(BaseModel):
    creados: int
    rechazados: List[ProductoBulkRechazo] = []


# ---------------------------------------------------------
# VEHÍCULOS (sin capacidad)
# ---------------------------------------------------------
class VehiculoBase(BaseModel):
    tipo: str = Field(..., pattern="^(camion|furgoneta|automovil|motocicleta)$")
    matricula: str = Field(..., min_length=1, description="Matricula del vehiculo")
    marca_modelo: str = Field(..., min_length=1, description="Marca y modelo del vehiculo")

    @field_validator('matricula', 'marca_modelo')
    @classmethod
    def validar_no_vacio(cls, v: str) -> str:
        string_limpio = v.strip()
        if not string_limpio:
            raise ValueError("El campo no puede estar vacio ni contener solo espacios.")
        return string_limpio

class VehiculoCreate(VehiculoBase):
    pass

class VehiculoUpdate(VehiculoBase):
    pass

class VehiculoOut(VehiculoBase):
    id: int
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# UBICACIONES
# ---------------------------------------------------------
class UbicacionBase(BaseModel):
    rack: str
    modulo: int
    nivel: int
    capacidad_m3: float = Field(..., gt=0, description="Capacidad maxima de volumen en m3")
    capacidad_kg: float = Field(..., gt=0, description="Capacidad maxima de peso en kg")

class UbicacionCreate(UbicacionBase):
    pass

class UbicacionOut(UbicacionBase):
    id: int
    codigo_ubicacion: Optional[str] = None
    es_cuarentena: bool = False
    model_config = ConfigDict(from_attributes=True)

class UbicacionCapacidadOut(BaseModel):
    id: int
    codigo_ubicacion: Optional[str] = None
    rack: str
    modulo: int
    nivel: int
    es_cuarentena: bool = False
    capacidad_m3: float
    capacidad_kg: float
    ocupado_m3: float
    ocupado_kg: float
    disponible_m3: float
    disponible_kg: float
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# INGRESOS Y RECEPCIÓN
# ---------------------------------------------------------
class IngresoDetalleCreate(BaseModel):
    producto_id: int
    cantidad: int = Field(..., gt=0)

class IngresoDetalleOut(IngresoDetalleCreate):
    id: int
    volumen_total_m3: float
    peso_total_kg: float
    model_config = ConfigDict(from_attributes=True)

class IngresoCreate(BaseModel):
    proveedor_id: int = Field(..., gt=0)
    empresa_transporte_id: Optional[int] = None
    chofer_id: Optional[int] = None
    vehiculo_id: Optional[int] = None
    nro_factura: Optional[str] = None
    nro_remision: Optional[str] = None
    detalles: List[IngresoDetalleCreate] = Field(..., min_length=1, max_length=MAX_ITEMS_POR_DOCUMENTO)

    @model_validator(mode='after')
    def validar_documento(self):
        factura = (self.nro_factura or '').strip()
        remision = (self.nro_remision or '').strip()
        if not factura and not remision:
            raise ValueError("Debes ingresar al menos el Nro. factura o el Nro. de remisión.")
        return self

class IngresoOut(BaseModel):
    id: int
    proveedor_id: Optional[int] = None
    empresa_transporte_id: Optional[int] = None
    chofer_id: Optional[int] = None
    vehiculo_id: Optional[int] = None

    nro_factura: Optional[str] = None
    nro_remision: Optional[str] = None

    usuario_ingreso_id: int
    fecha_ingreso: datetime
    detalles: List[IngresoDetalleOut] = []
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# INVENTARIO Y ALMACENAMIENTO
# ---------------------------------------------------------
class InventarioOut(BaseModel):
    id: int
    producto_id: int
    ubicacion_id: int
    cantidad: int
    fecha_ingreso: datetime
    producto: Optional[ProductoOut] = None
    model_config = ConfigDict(from_attributes=True)

class InventarioTotales(BaseModel):
    cantidad: int = 0
    peso_kg: float
    volumen_m3: float

class InventarioPage(BaseModel):
    items: List[InventarioOut]
    total: int
    page: int
    page_size: int
    totales: InventarioTotales

class TransferenciaStockRequest(BaseModel):
    ubicacion_origen_id: int
    ubicacion_destino_id: int
    proveedor_id: int
    producto_id: int
    cantidad: int = Field(..., gt=0)


class TransferenciaBulkItem(BaseModel):
    ubicacion_origen_id: int
    ubicacion_destino_id: int
    proveedor_id: int
    codigo: str = Field(..., min_length=1, max_length=50)
    cantidad: int = Field(..., gt=0)

    @field_validator("codigo")
    @classmethod
    def validar_codigo(cls, v: str) -> str:
        codigo = v.strip()
        if not codigo:
            raise ValueError("El código no puede estar vacío.")
        return codigo


class TransferenciaBulkRequest(BaseModel):
    items: List[Dict[str, Any]] = Field(..., min_length=1, max_length=MAX_ITEMS_POR_DOCUMENTO)


class TransferenciaBulkRechazo(BaseModel):
    fila: int
    ubicacion_origen_id: Optional[int] = None
    ubicacion_destino_id: Optional[int] = None
    proveedor_id: Optional[int] = None
    codigo: str = ""
    cantidad: Optional[int] = None
    motivo: str


class TransferenciaBulkResponse(BaseModel):
    transferidas: int
    rechazadas: List[TransferenciaBulkRechazo] = []


# ---------------------------------------------------------
# PEDIDOS DE EGRESO Y DESPACHO
# ---------------------------------------------------------
class PedidoEgresoDetalleCreate(BaseModel):
    producto_id: int
    cantidad: int = Field(..., gt=0)

class DevolucionStockItem(BaseModel):
    producto_id: int
    ubicacion_id: int
    cantidad: int = Field(..., gt=0)

class DevolucionStockRequest(BaseModel):
    items: List[DevolucionStockItem] = Field(..., min_length=1)

class PedidoEgresoAsignacionOut(BaseModel):
    id: int
    producto_id: int
    ubicacion_id: int
    cantidad: int
    ubicacion: Optional[UbicacionOut] = None
    model_config = ConfigDict(from_attributes=True)

class PedidoEgresoDetalleOut(PedidoEgresoDetalleCreate):
    id: int
    volumen_total_m3: float
    peso_total_kg: float
    producto: Optional[ProductoOut] = None
    asignaciones: List[PedidoEgresoAsignacionOut] = []
    model_config = ConfigDict(from_attributes=True)

class PedidoEgresoCreate(BaseModel):
    nro_factura: Optional[str] = None
    nro_remision: Optional[str] = None
    consignatario_id: int
    empresa_transporte_id: Optional[int] = None
    chofer_id: Optional[int] = None
    vehiculo_id: Optional[int] = None
    fecha_despacho_requerida: date
    detalles: List[PedidoEgresoDetalleCreate] = Field(..., min_length=1, max_length=MAX_ITEMS_POR_DOCUMENTO)

    @model_validator(mode='after')
    def validar_documento(self):
        factura = (self.nro_factura or '').strip()
        remision = (self.nro_remision or '').strip()
        if not factura and not remision:
            raise ValueError("Debes ingresar al menos el Nro. factura o el Nro. de remisión.")
        return self

class PedidoEgresoUpdate(BaseModel):
    nro_factura: Optional[str] = None
    nro_remision: Optional[str] = None
    consignatario_id: Optional[int] = None
    empresa_transporte_id: Optional[int] = None
    chofer_id: Optional[int] = None
    vehiculo_id: Optional[int] = None
    fecha_despacho_requerida: Optional[date] = None
    detalles: Optional[List[PedidoEgresoDetalleCreate]] = Field(None, max_length=MAX_ITEMS_POR_DOCUMENTO)
    devoluciones: Optional[List[DevolucionStockItem]] = Field(None, max_length=MAX_ITEMS_POR_DOCUMENTO)

class PedidoEgresoOut(BaseModel):
    id: int
    nro_factura: str
    nro_remision: str
    consignatario_id: int
    empresa_transporte_id: Optional[int] = None
    chofer_id: Optional[int] = None
    vehiculo_id: Optional[int] = None
    fecha_despacho_requerida: date
    status: str
    usuario_egreso_id: Optional[int] = None
    fecha_creacion: datetime
    detalles: List[PedidoEgresoDetalleOut] = []

    # Entidades asociadas para visualizacion
    consignatario: Optional[EntidadOut] = None
    empresa_transporte: Optional[EntidadOut] = None
    chofer: Optional[EntidadOut] = None
    vehiculo: Optional[VehiculoOut] = None

    model_config = ConfigDict(from_attributes=True)

class PedidoEgresoPage(BaseModel):
    items: List[PedidoEgresoOut]
    total: int
    page: int
    page_size: int

class DetallePreparadoItem(BaseModel):
    id: int
    cantidad: int = Field(..., ge=0)

class CambiarStatusEgresoRequest(BaseModel):
    nuevo_status: str = Field(..., pattern="^(pendiente|procesado|entregado)$")
    detalles_preparados: Optional[List[DetallePreparadoItem]] = None
    devoluciones: Optional[List[DevolucionStockItem]] = Field(None, max_length=MAX_ITEMS_POR_DOCUMENTO)

# ---------------------------------------------------------
# REPORTE DE INGRESO
# ---------------------------------------------------------

class ReporteIngresoItemOut(BaseModel):
    ingreso_id: int
    fecha_ingreso: datetime
    usuario_ingreso: str
    proveedor_ruc: Optional[str] = None
    proveedor_nombre: Optional[str] = None
    empresa_transporte: Optional[str] = None
    chofer: Optional[str] = None
    vehiculo: Optional[str] = None
    nro_factura: Optional[str] = None
    nro_remision: Optional[str] = None

    codigo: str
    descripcion: str
    cantidad: int
    volumen_total_m3: float
    peso_total_kg: float

    model_config = ConfigDict(from_attributes=True)

class ReporteEgresoItemOut(BaseModel):
    pedido_id: int
    fecha_creacion: datetime
    fecha_despacho_requerida: date
    status: str
    usuario_egreso: Optional[str] = None
    consignatario_ruc: str
    consignatario_nombre: str
    empresa_transporte: Optional[str] = None
    chofer: Optional[str] = None
    vehiculo: Optional[str] = None
    nro_factura: str
    nro_remision: str

    codigo: str
    descripcion: str
    cantidad: int
    volumen_total_m3: float
    peso_total_kg: float

    model_config = ConfigDict(from_attributes=True)

class StockResumenOut(BaseModel):
    codigo: str
    descripcion: str
    proveedor: str
    cantidad: int
    volumen_m3: float
    peso_kg: float
    model_config = ConfigDict(from_attributes=True)

class StockDetalleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    codigo: str
    descripcion: str
    proveedor: str
    cantidad: int
    ubicacion: str
    fecha_ingreso: datetime
    volumen_m3: float
    peso_kg: float

class KardexItemOut(BaseModel):
    fecha: datetime
    tipo: str
    codigo: str
    descripcion: str
    factura_ingreso: Optional[str] = None
    factura_egreso: Optional[str] = None
    cantidad: int
    saldo: int
    model_config = ConfigDict(from_attributes=True)