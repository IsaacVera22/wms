from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import or_, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload
from pydantic import ValidationError
from typing import List, Optional, Union

from app.database import get_db
from app.models.models import Entidad, RolEntidad, Producto, Ubicacion, Usuario, Vehiculo, IngresoDetalle, PedidoEgresoDetalle, Inventario
from app.schemas.schemas import (
    EntidadCreate, EntidadOut,
    ProductoCreate, ProductoOut,
    ProductosLookupRequest, ProductoLookupItem,
    ProductoBulkRequest, ProductoBulkResponse, ProductoBulkItem, ProductoBulkRechazo,
    UbicacionCreate, UbicacionOut, UbicacionCapacidadOut,
    VehiculoCreate, VehiculoUpdate, VehiculoOut,
    Page,
)
from app.core.security import get_current_user
from app.services import capacidad_service, inventario_service

router = APIRouter(prefix="/maestros", tags=["Maestros y Configuración"])

def _buscar(q: Optional[str], *columnas):
    """Condición OR con ILIKE sobre varias columnas (escapa % y _)."""
    if q and q.strip():
        return or_(*[c.icontains(q.strip(), autoescape=True) for c in columnas])
    return None


def _paginar(query, order_by: list, page: int, page_size: int):
    total = query.count()
    items = query.order_by(*order_by).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": items, "total": total, "page": page, "page_size": page_size}

# ---------------------------------------------------------
# ENTIDADES Y ROLES (Unificado)
# ---------------------------------------------------------
@router.get("/entidades", response_model=Union[Page[EntidadOut], List[EntidadOut]])
def listar_entidades(
    rol: Optional[str] = Query(None, description="Filtrar por nombre de rol (ej: proveedor, transporte, chofer, consignatario)"),
    solo_activas: bool = Query(True, description="Por defecto devuelve solo entidades activas."),
    activo: Optional[bool] = Query(None, description="Estado exacto; tiene prioridad sobre solo_activas"),
    q: Optional[str] = Query(None, max_length=100),
    page: Optional[int] = Query(None, ge=1, description="Si se envía, la respuesta es paginada"),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    query = db.query(Entidad).options(selectinload(Entidad.roles))

    if activo is not None:
        query = query.filter(Entidad.activo == activo)
    elif solo_activas:
        query = query.filter(Entidad.activo == True)

    if rol:
        query = query.join(Entidad.roles).filter(RolEntidad.nombre == rol.lower())

    cond = _buscar(q, Entidad.razon_social_nombre, Entidad.ruc_ci)
    if cond is not None:
        query = query.filter(cond)

    if page is None:
        return query.all()
    return _paginar(query, [Entidad.razon_social_nombre, Entidad.id], page, page_size)


@router.post("/entidades", response_model=EntidadOut, status_code=status.HTTP_201_CREATED)
def crear_entidad(
    entidad_data: EntidadCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """
    Crea una nueva entidad y le asocia los roles indicados.
    """
    # 1. Verificar si el RUC/CI ya existe
    existe = db.query(Entidad).filter(Entidad.ruc_ci == entidad_data.ruc_ci).first()
    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El RUC o C.I. ingresado ya se encuentra registrado."
        )

    # 2. Buscar y validar los roles solicitados en la base de datos
    roles_db = db.query(RolEntidad).filter(RolEntidad.nombre.in_([r.lower() for r in entidad_data.roles])).all()
    if not roles_db:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ninguno de los roles especificados es válido."
        )

    # 3. Crear la entidad sin el campo roles en el constructor
    datos = entidad_data.model_dump(exclude={"roles"})
    nueva_entidad = Entidad(**datos)
    nueva_entidad.roles = roles_db

    db.add(nueva_entidad)
    db.commit()
    db.refresh(nueva_entidad)
    return nueva_entidad

@router.get("/entidades/{entidad_id}", response_model=EntidadOut)
def obtener_entidad(
    entidad_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):

    """Obtiene el detalle de una entidad especifica por su ID."""
    entidad = db.query(Entidad).filter(Entidad.id == entidad_id).first()
    if not entidad:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La entidad especificada no existe."
        )
    return entidad

@router.put("/entidades/{entidad_id}", response_model=EntidadOut)
def actualizar_entidad(
    entidad_id: int,
    entidad_data: EntidadCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Actualiza la informacion de una entidad y actualiza sus roles asignados."""
    entidad = db.query(Entidad).filter(Entidad.id == entidad_id).first()
    if not entidad:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La entidad especificada no existe."
        )
    
    if entidad.ruc_ci != entidad_data.ruc_ci:
        existe_ruc = db.query(Entidad).filter(
            Entidad.ruc_ci == entidad_data.ruc_ci,
            Entidad.id != entidad_id
        ).first()
        if existe_ruc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El RUC o CI ingresado ya pertenece a otra entidad."
            )
    
    roles_db = db.query(RolEntidad).filter(
        RolEntidad.nombre.in_([r.lower() for r in entidad_data.roles])
    ).all()
    if not roles_db:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ninguno de los roles especificados es valido."
        )
    
    datos = entidad_data.model_dump(exclude={"roles"})
    for clave, valor in datos.items():
        setattr(entidad, clave, valor)
    
    entidad.roles = roles_db

    db.commit()
    db.refresh(entidad)
    return entidad

@router.patch("/entidades/{entidad_id}/desactivar", response_model=EntidadOut)
def alternar_estado_entidad(
    entidad_id: int,
    activo: bool = Query(..., description="Estado activo true/false"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """
    Desactiva o activa una entidad en lugar de eliminarla para preservar el historial.
    """
    entidad = db.query(Entidad).filter(Entidad.id == entidad_id).first()
    if not entidad:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La entidad especificada no existe."
        )
    
    entidad.activo = activo
    db.commit()
    db.refresh(entidad)
    return entidad

# ---------------------------------------------------------
# PRODUCTOS / SKUs
# ---------------------------------------------------------
def validar_proveedor(proveedor_id: int, db: Session) -> Entidad:
    """Verifica que la entidad exista y tenga el rol 'proveedor'."""
    proveedor = db.query(Entidad).filter(Entidad.id == proveedor_id).first()
    if not proveedor or not any(r.nombre == "proveedor" for r in proveedor.roles):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El proveedor especificado no existe o no tiene el rol 'proveedor'."
        )
    return proveedor


@router.get("/productos", response_model=Union[Page[ProductoOut], List[ProductoOut]])
def listar_productos(
    busqueda: Optional[str] = Query(None, description="Filtrar productos por código o descripción"),
    proveedor_id: Optional[int] = Query(None, description="Filtrar productos por proveedor"),
    con_existencia: bool = Query(False, description="Solo productos que hayan tenido movimientos de stock"),
    solo_con_stock: bool = Query(False, description="Solo productos con cantidad disponible mayor a 0"),
    page: Optional[int] = Query(None, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    query = db.query(Producto).options(joinedload(Producto.proveedor))
    if proveedor_id:
        query = query.filter(Producto.proveedor_id == proveedor_id)
    if con_existencia:
        from sqlalchemy import select, union
        ids_ingreso = select(IngresoDetalle.producto_id)
        ids_egreso = select(PedidoEgresoDetalle.producto_id)
        query = query.filter(Producto.id.in_(ids_ingreso.union(ids_egreso)))
    if solo_con_stock:
        ids_con_stock = (
            select(Inventario.producto_id)
            .group_by(Inventario.producto_id)
            .having(func.sum(Inventario.cantidad) > 0)
        )
        query = query.filter(Producto.id.in_(ids_con_stock))
    cond = _buscar(busqueda, Producto.codigo, Producto.descripcion)
    if cond is not None:
        query = query.filter(cond)

    orden = [Producto.codigo.asc(), Producto.id.asc()]
    if page is None:
        return query.order_by(*orden).all()
    return _paginar(query, orden, page, page_size)


@router.post("/productos/resolver", response_model=List[ProductoLookupItem])
def resolver_codigos(
    lookup_data: ProductosLookupRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Resuelve una lista de codigos en una sola consulta (para pegado masivo en grillas)."""
    normalizados = []
    vistos = set()
    for codigo in lookup_data.codigos:
        valor = (codigo or "").strip()
        if not valor:
            continue
        clave = valor.lower()
        if clave in vistos:
            continue
        vistos.add(clave)
        normalizados.append(valor)

    if not normalizados:
        return []

    query = db.query(Producto).filter(
        func.lower(Producto.codigo).in_([c.lower() for c in normalizados])
    )
    if lookup_data.proveedor_id is not None:
        query = query.filter(Producto.proveedor_id == lookup_data.proveedor_id)

    productos = query.all()
    por_codigo = {}
    for producto in productos:
        clave = (producto.codigo or "").strip().lower()
        por_codigo.setdefault(clave, []).append(producto)

    stocks = {}
    if lookup_data.incluir_stock:
        stocks = inventario_service.stock_disponible_por_producto(
            db, [p.id for p in productos]
        )

    resultado = []
    for codigo in normalizados:
        coincidencias = por_codigo.get(codigo.lower(), [])
        if len(coincidencias) > 1:
            resultado.append({"codigo": codigo, "encontrado": False, "ambiguo": True})
            continue
        if not coincidencias:
            resultado.append({"codigo": codigo, "encontrado": False})
            continue

        producto = coincidencias[0]
        item = {
            "codigo": codigo,
            "encontrado": True,
            "producto_id": producto.id,
            "descripcion": producto.descripcion,
            "volumen_m3": float(producto.volumen_m3) if producto.volumen_m3 is not None else 0.0,
            "peso_kg": float(producto.peso_kg) if producto.peso_kg is not None else 0.0,
            "proveedor_id": producto.proveedor_id,
        }
        if lookup_data.incluir_stock:
            item["stock_disponible"] = stocks.get(producto.id, 0)
        resultado.append(item)

    return resultado


_CAMPOS_BULK = {
    "codigo": "Código",
    "descripcion": "Descripción",
    "alto_cm": "Alto",
    "largo_cm": "Largo",
    "ancho_cm": "Ancho",
    "peso_kg": "Peso",
}


def _motivo_validacion_bulk(exc: ValidationError) -> str:
    """Primer error de validación en español, con el nombre del campo."""
    error = exc.errors()[0]
    loc = error.get("loc") or ()
    campo = str(loc[-1]) if loc else ""
    nombre = _CAMPOS_BULK.get(campo, campo or "Producto")
    tipo = error.get("type")

    if tipo == "missing":
        detalle = "es obligatorio"
    elif tipo in ("string_too_short", "too_short"):
        detalle = "no puede estar vacío"
    elif tipo == "string_too_long":
        detalle = "supera los 50 caracteres"
    elif tipo == "greater_than":
        detalle = "debe ser mayor que 0"
    elif tipo == "less_than":
        detalle = "debe ser menor que 100000000"
    elif tipo in ("float_parsing", "float_type", "int_parsing"):
        detalle = "debe ser un número válido"
    elif tipo == "string_type":
        detalle = "debe ser texto"
    elif tipo == "model_type":
        detalle = "debe ser un objeto con los campos del producto"
    elif tipo == "value_error":
        detalle = (error.get("msg") or "valor inválido").replace("Value error, ", "")
    else:
        detalle = error.get("msg") or "valor inválido"

    return f"{nombre}: {detalle}"


@router.post("/productos/bulk", response_model=ProductoBulkResponse, status_code=status.HTTP_200_OK)
def crear_productos_bulk(
    bulk_data: ProductoBulkRequest,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Crea productos en lote, guardando las filas válidas y devolviendo los rechazos."""
    validar_proveedor(bulk_data.proveedor_id, db)

    rechazados: List[ProductoBulkRechazo] = []
    validos = []
    vistos = set()

    for indice, item in enumerate(bulk_data.items, start=1):
        codigo_enviado = ""
        if isinstance(item, dict):
            codigo_enviado = str(item.get("codigo") or "").strip()

        try:
            datos = ProductoBulkItem.model_validate(item)
        except ValidationError as exc:
            rechazados.append(ProductoBulkRechazo(
                fila=indice,
                codigo=codigo_enviado,
                motivo=_motivo_validacion_bulk(exc),
            ))
            continue

        clave = datos.codigo.strip().lower()
        if clave in vistos:
            rechazados.append(ProductoBulkRechazo(
                fila=indice,
                codigo=datos.codigo,
                motivo="Código duplicado en el lote",
            ))
            continue
        vistos.add(clave)
        validos.append((indice, datos))

    existentes = set()
    if vistos:
        existentes = {
            (codigo or "").strip().lower()
            for (codigo,) in (
                db.query(Producto.codigo)
                .filter(
                    Producto.proveedor_id == bulk_data.proveedor_id,
                    func.lower(Producto.codigo).in_(list(vistos)),
                )
                .all()
            )
        }

    a_insertar = []
    for fila, datos in validos:
        clave = datos.codigo.strip().lower()
        if clave in existentes:
            rechazados.append(ProductoBulkRechazo(
                fila=fila,
                codigo=datos.codigo,
                motivo="El código ya existe para este proveedor",
            ))
            continue
        a_insertar.append((fila, datos))

    creados = 0
    for fila, datos in a_insertar:
        try:
            with db.begin_nested():
                db.add(Producto(
                    proveedor_id=bulk_data.proveedor_id,
                    codigo=datos.codigo,
                    descripcion=datos.descripcion,
                    alto_cm=datos.alto_cm,
                    largo_cm=datos.largo_cm,
                    ancho_cm=datos.ancho_cm,
                    peso_kg=datos.peso_kg,
                ))
        except IntegrityError:
            rechazados.append(ProductoBulkRechazo(
                fila=fila,
                codigo=datos.codigo,
                motivo="El código ya existe para este proveedor",
            ))
            continue
        creados += 1

    db.commit()
    rechazados.sort(key=lambda r: r.fila)
    return ProductoBulkResponse(creados=creados, rechazados=rechazados)


@router.post("/productos", response_model=ProductoOut, status_code=status.HTTP_201_CREATED)
def crear_producto(
    producto_data: ProductoCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Crea un nuevo artículo o SKU para el almacén."""
    validar_proveedor(producto_data.proveedor_id, db)

    existe = db.query(Producto).filter(
        Producto.proveedor_id == producto_data.proveedor_id,
        Producto.codigo == producto_data.codigo
    ).first()

    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El código SKU ya existe para este proveedor."
        )

    datos = producto_data.model_dump()

    nuevo_producto = Producto(**datos)
    db.add(nuevo_producto)
    db.commit()
    db.refresh(nuevo_producto)
    return nuevo_producto

@router.put("/productos/{producto_id}", response_model=ProductoOut)
def actualizar_producto(
    producto_id: int,
    producto_data: ProductoCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Actualiza la informacion de un producto existente."""
    validar_proveedor(producto_data.proveedor_id, db)

    producto = db.query(Producto).filter(Producto.id == producto_id).first()
    if not producto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto especificado no existe."
        )

    if producto.codigo != producto_data.codigo or producto.proveedor_id != producto_data.proveedor_id:
        existe = db.query(Producto).filter(
            Producto.proveedor_id == producto_data.proveedor_id,
            Producto.codigo == producto_data.codigo,
            Producto.id != producto_id
        ).first()
        if existe:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe otro producto con este código para el proveedor seleccionado."
            )

    datos = producto_data.model_dump()

    capacidad_service.validar_edicion_producto(
        db,
        producto,
        datos["alto_cm"],
        datos["largo_cm"],
        datos["ancho_cm"],
        datos["peso_kg"],
    )

    for clave, valor in datos.items():
        setattr(producto, clave, valor)

    db.commit()
    db.refresh(producto)
    return producto

# ---------------------------------------------------------
# UBICACIONES
# ---------------------------------------------------------
@router.get("/ubicaciones/racks", response_model=List[str])
def listar_racks(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Racks existentes, para el filtro (con paginación ya no se pueden deducir de la página)."""
    return [r for (r,) in db.query(Ubicacion.rack).distinct().order_by(Ubicacion.rack).all()]


@router.get("/ubicaciones/filtros")
def listar_filtros_ubicaciones(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Valores disponibles para los filtros de ubicaciones."""
    return {
        "racks": [r for (r,) in db.query(Ubicacion.rack).distinct().order_by(Ubicacion.rack).all()],
        "modulos": [m for (m,) in db.query(Ubicacion.modulo).distinct().order_by(Ubicacion.modulo).all()],
        "niveles": [n for (n,) in db.query(Ubicacion.nivel).distinct().order_by(Ubicacion.nivel).all()],
    }


@router.get("/ubicaciones", response_model=Union[Page[UbicacionOut], List[UbicacionOut]])
def listar_ubicaciones(
    q: Optional[str] = Query(None, max_length=100),
    rack: Optional[str] = Query(None, max_length=10),
    modulo: Optional[int] = Query(None, ge=1),
    nivel: Optional[int] = Query(None, ge=1),
    page: Optional[int] = Query(None, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    query = db.query(Ubicacion)
    if rack:
        query = query.filter(Ubicacion.rack == rack)
    if modulo is not None:
        query = query.filter(Ubicacion.modulo == modulo)
    if nivel is not None:
        query = query.filter(Ubicacion.nivel == nivel)
    cond = _buscar(q, Ubicacion.codigo_ubicacion, Ubicacion.rack)
    if cond is not None:
        query = query.filter(cond)

    if page is None:
        return query.all()
    return _paginar(query, [Ubicacion.rack, Ubicacion.modulo, Ubicacion.nivel, Ubicacion.id], page, page_size)


@router.get("/ubicaciones/{ubicacion_id}/capacidad", response_model=UbicacionCapacidadOut)
def obtener_capacidad_ubicacion(
    ubicacion_id: int,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Capacidad, ocupacion y disponibilidad actual de una ubicacion."""
    resultado = capacidad_service.obtener_capacidad_ubicacion(db, ubicacion_id)
    if not resultado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La ubicación especificada no existe."
        )
    return resultado


@router.post("/ubicaciones", response_model=UbicacionOut, status_code=status.HTTP_201_CREATED)
def crear_ubicacion(
    ubicacion_data: UbicacionCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Indexa una nueva ubicación física en el depósito."""
    existe = db.query(Ubicacion).filter(
        Ubicacion.rack == ubicacion_data.rack.upper(),
        Ubicacion.modulo == ubicacion_data.modulo,
        Ubicacion.nivel == ubicacion_data.nivel
    ).first()

    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La combinación de Rack, Módulo y Nivel ya existe."
        )

    datos = ubicacion_data.model_dump()
    datos["rack"] = datos["rack"].upper()
    
    nueva_ub = Ubicacion(**datos)
    db.add(nueva_ub)
    db.commit()
    db.refresh(nueva_ub)
    return nueva_ub

@router.put("/ubicaciones/{ubicacion_id}", response_model=UbicacionOut)
def actualizar_ubicacion(
    ubicacion_id: int,
    ubicacion_data: UbicacionCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Actualiza una ubicación física existente."""
    ubicacion = db.query(Ubicacion).filter(Ubicacion.id == ubicacion_id).first()
    if not ubicacion:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La ubicación especificada no existe."
        )

    datos = ubicacion_data.model_dump()
    datos["rack"] = datos["rack"].upper()

    if ubicacion.es_cuarentena:
        if (
            datos["rack"] != (ubicacion.rack or "").upper()
            or int(datos["modulo"]) != int(ubicacion.modulo)
            or int(datos["nivel"]) != int(ubicacion.nivel)
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="En la ubicación de cuarentena solo se pueden modificar capacidad_m3 y capacidad_kg."
            )
    else:
        existe = db.query(Ubicacion).filter(
            Ubicacion.rack == datos["rack"],
            Ubicacion.modulo == datos["modulo"],
            Ubicacion.nivel == datos["nivel"],
            Ubicacion.id != ubicacion_id
        ).first()
        if existe:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La combinación de Rack, Módulo y Nivel ya existe."
            )

    capacidad_service.validar_capacidad_no_menor_ocupacion(
        db,
        ubicacion,
        datos["capacidad_m3"],
        datos["capacidad_kg"],
    )

    if ubicacion.es_cuarentena:
        ubicacion.capacidad_m3 = datos["capacidad_m3"]
        ubicacion.capacidad_kg = datos["capacidad_kg"]
    else:
        for clave, valor in datos.items():
            setattr(ubicacion, clave, valor)

    db.commit()
    db.refresh(ubicacion)
    return ubicacion

# ---------------------------------------------------------
# VEHICULOS
# ---------------------------------------------------------

@router.get("/vehiculos", response_model=Union[Page[VehiculoOut], List[VehiculoOut]])
def listar_vehiculos(
    q: Optional[str] = Query(None, max_length=100),
    tipo: Optional[str] = Query(None), # <-- ¡FALTA ESTA LÍNEA!
    page: Optional[int] = Query(None, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    query = db.query(Vehiculo)

    # Filtro por tipo
    if tipo:
        query = query.filter(Vehiculo.tipo == tipo)
        
    # Búsqueda por texto (solo matrícula y marca/modelo)
    cond = _buscar(q, Vehiculo.matricula, Vehiculo.marca_modelo)
    if cond is not None:
        query = query.filter(cond)

    orden = [Vehiculo.matricula.asc(), Vehiculo.id.asc()]
    if page is None:
        return query.order_by(*orden).all()
    return _paginar(query, orden, page, page_size)

@router.post("/vehiculos", response_model=VehiculoOut, status_code=status.HTTP_201_CREATED)
def crear_vehiculo(
    vehiculo_data: VehiculoCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Registra un nuevo vehiculo en el sistema."""
    matricula_limpia = vehiculo_data.matricula.strip().upper()

    existe = db.query(Vehiculo).filter(Vehiculo.matricula == matricula_limpia).first()
    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un vehiculo registrado con esta matricula."
        )

    datos = vehiculo_data.model_dump()
    datos["matricula"] = matricula_limpia
    datos["marca_modelo"] = datos["marca_modelo"].strip()

    nuevo_vehiculo = Vehiculo(**datos)
    db.add(nuevo_vehiculo)
    db.commit()
    db.refresh(nuevo_vehiculo)
    return nuevo_vehiculo

@router.put("/vehiculos/{vehiculo_id}", response_model=VehiculoOut)
def actualizar_vehiculo(
    vehiculo_id: int,
    vehiculo_data: VehiculoUpdate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    """Actualiza la informacion de un vehiculo existente"""
    vehiculo = db.query(Vehiculo).filter(Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El vehiculo especificado no existe."
        )

    matricula_limpia = vehiculo_data.matricula.strip().upper()

    if vehiculo.matricula != matricula_limpia:
        existe = db.query(Vehiculo).filter(
            Vehiculo.matricula == matricula_limpia,
            Vehiculo.id != vehiculo_id
        ).first()
        if existe:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe otro vehiculo registrado con esta matricula."
            )

    datos = vehiculo_data.model_dump()
    datos["matricula"] = matricula_limpia
    datos["marca_modelo"] = datos["marca_modelo"].strip()

    for clave, valor in datos.items():
        setattr(vehiculo, clave, valor)

    db.commit()
    db.refresh(vehiculo)
    return vehiculo