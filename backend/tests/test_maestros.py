import pytest


def _payload_entidad(ruc="123456", nombre="Proveedor SA", roles=("proveedor",), activo=True):
    return {
        "ruc_ci": ruc,
        "razon_social_nombre": nombre,
        "roles": list(roles),
        "activo": activo,
    }


def _payload_producto(proveedor_id, codigo="SKU-1", alto=10, largo=10, ancho=10, peso=2):
    return {
        "proveedor_id": proveedor_id,
        "codigo": codigo,
        "descripcion": "Producto de prueba",
        "alto_cm": alto,
        "largo_cm": largo,
        "ancho_cm": ancho,
        "peso_kg": peso,
    }


# ---------------------------------------------------------
# ENTIDADES
# ---------------------------------------------------------
def test_entidad_crud_y_validaciones(client, admin_headers):
    creada = client.post("/maestros/entidades", json=_payload_entidad(), headers=admin_headers)
    assert creada.status_code == 201
    entidad = creada.json()
    assert entidad["ruc_ci"] == "123456"
    assert [r["nombre"] for r in entidad["roles"]] == ["proveedor"]

    duplicada = client.post("/maestros/entidades", json=_payload_entidad(), headers=admin_headers)
    assert duplicada.status_code == 400

    rol_invalido = client.post(
        "/maestros/entidades",
        json=_payload_entidad(ruc="999", roles=("inexistente",)),
        headers=admin_headers,
    )
    assert rol_invalido.status_code == 400

    listado = client.get(
        "/maestros/entidades",
        params={"rol": "proveedor"},
        headers=admin_headers,
    )
    assert listado.status_code == 200
    assert len(listado.json()) == 1

    desactivada = client.patch(
        f"/maestros/entidades/{entidad['id']}/desactivar",
        params={"activo": False},
        headers=admin_headers,
    )
    assert desactivada.status_code == 200
    assert desactivada.json()["activo"] is False

    activas = client.get("/maestros/entidades", headers=admin_headers)
    assert activas.json() == []

    todas = client.get(
        "/maestros/entidades",
        params={"solo_activas": False},
        headers=admin_headers,
    )
    assert len(todas.json()) == 1

    inexistente = client.get("/maestros/entidades/9999", headers=admin_headers)
    assert inexistente.status_code == 404


# ---------------------------------------------------------
# PRODUCTOS
# ---------------------------------------------------------
def test_crear_producto_calcula_volumen_y_valida_codigo(client, admin_headers, crear_entidad):
    proveedor_id = crear_entidad(roles=["proveedor"])

    response = client.post(
        "/maestros/productos",
        json=_payload_producto(proveedor_id, alto=20, largo=10, ancho=10),
        headers=admin_headers,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["volumen_m3"] == pytest.approx(0.002)
    assert data["proveedor"]["id"] == proveedor_id

    duplicado = client.post(
        "/maestros/productos",
        json=_payload_producto(proveedor_id),
        headers=admin_headers,
    )
    assert duplicado.status_code == 400

    otro_proveedor = crear_entidad(roles=["proveedor"])
    mismo_codigo = client.post(
        "/maestros/productos",
        json=_payload_producto(otro_proveedor),
        headers=admin_headers,
    )
    assert mismo_codigo.status_code == 201

    cliente = crear_entidad(roles=["consignatario"])
    proveedor_invalido = client.post(
        "/maestros/productos",
        json=_payload_producto(cliente, codigo="OTRO"),
        headers=admin_headers,
    )
    assert proveedor_invalido.status_code == 400
    assert "proveedor" in proveedor_invalido.json()["detail"].lower()


def test_productos_resolver_y_ambiguedad(
    client, admin_headers, crear_entidad, crear_producto, agregar_stock, cuarentena_id
):
    proveedor_a = crear_entidad(roles=["proveedor"])
    proveedor_b = crear_entidad(roles=["proveedor"])
    producto_a = crear_producto(proveedor_a, codigo="SKU-COMPARTIDO")
    crear_producto(proveedor_b, codigo="SKU-COMPARTIDO")
    agregar_stock(producto_a, cuarentena_id, 7)

    ambiguo = client.post(
        "/maestros/productos/resolver",
        json={"codigos": ["sku-compartido", "NO-EXISTE"]},
        headers=admin_headers,
    )
    assert ambiguo.status_code == 200
    items = ambiguo.json()
    assert items[0]["ambiguo"] is True
    assert items[0]["encontrado"] is False
    assert items[1]["encontrado"] is False

    con_proveedor = client.post(
        "/maestros/productos/resolver",
        json={
            "codigos": ["sku-compartido"],
            "incluir_stock": True,
            "proveedor_id": proveedor_a,
        },
        headers=admin_headers,
    )
    assert con_proveedor.status_code == 200
    item = con_proveedor.json()[0]
    assert item["encontrado"] is True
    assert item["producto_id"] == producto_a
    assert item["stock_disponible"] == 7
    assert item["volumen_m3"] == pytest.approx(0.001)
    assert item["peso_kg"] == pytest.approx(2)


def test_productos_bulk_crea_validos_y_reporta_rechazos(client, admin_headers, crear_entidad):
    proveedor_id = crear_entidad(roles=["proveedor"])

    def item(codigo, alto=10):
        return {
            "codigo": codigo,
            "descripcion": "Producto bulk",
            "alto_cm": alto,
            "largo_cm": 10,
            "ancho_cm": 10,
            "peso_kg": 2,
        }

    response = client.post(
        "/maestros/productos/bulk",
        json={
            "proveedor_id": proveedor_id,
            "items": [item("BULK-1"), item("BULK-2", alto=0), item("bulk-1")],
        },
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["creados"] == 1
    assert len(data["rechazados"]) == 2
    assert [r["fila"] for r in data["rechazados"]] == [2, 3]
    assert "Alto" in data["rechazados"][0]["motivo"]
    assert "duplicado" in data["rechazados"][1]["motivo"].lower()

    listado = client.get(
        "/maestros/productos",
        params={"proveedor_id": proveedor_id},
        headers=admin_headers,
    )
    assert [p["codigo"] for p in listado.json()] == ["BULK-1"]


def test_actualizar_producto_valida_capacidad_ocupada(
    client, admin_headers, crear_entidad, crear_producto, crear_ubicacion, agregar_stock
):
    proveedor_id = crear_entidad(roles=["proveedor"])
    producto_id = crear_producto(proveedor_id, codigo="CAP-1")
    ubicacion_id = crear_ubicacion(capacidad_m3=0.01, capacidad_kg=100)
    agregar_stock(producto_id, ubicacion_id, 5)

    excede = client.put(
        f"/maestros/productos/{producto_id}",
        json=_payload_producto(proveedor_id, codigo="CAP-1", alto=20, largo=20, ancho=20),
        headers=admin_headers,
    )
    assert excede.status_code == 400
    assert excede.json()["detail"]["code"] == "capacidad_producto"

    valido = client.put(
        f"/maestros/productos/{producto_id}",
        json=_payload_producto(proveedor_id, codigo="CAP-1", alto=10, largo=10, ancho=10, peso=3),
        headers=admin_headers,
    )
    assert valido.status_code == 200
    assert valido.json()["peso_kg"] == pytest.approx(3)


# ---------------------------------------------------------
# UBICACIONES
# ---------------------------------------------------------
def test_ubicaciones_crud_y_capacidad(client, admin_headers, crear_entidad, crear_producto, agregar_stock):
    creada = client.post(
        "/maestros/ubicaciones",
        json={"rack": "z10", "modulo": 2, "nivel": 3, "capacidad_m3": 100, "capacidad_kg": 100},
        headers=admin_headers,
    )
    assert creada.status_code == 201
    ubicacion = creada.json()
    assert ubicacion["rack"] == "Z10"
    assert ubicacion["codigo_ubicacion"] == "Z10-2-3"

    duplicada = client.post(
        "/maestros/ubicaciones",
        json={"rack": "Z10", "modulo": 2, "nivel": 3, "capacidad_m3": 100, "capacidad_kg": 100},
        headers=admin_headers,
    )
    assert duplicada.status_code == 400

    proveedor_id = crear_entidad(roles=["proveedor"])
    producto_id = crear_producto(proveedor_id)
    agregar_stock(producto_id, ubicacion["id"], 50)

    capacidad = client.get(
        f"/maestros/ubicaciones/{ubicacion['id']}/capacidad",
        headers=admin_headers,
    )
    assert capacidad.status_code == 200
    assert capacidad.json()["ocupado_m3"] == pytest.approx(0.05)
    assert capacidad.json()["ocupado_kg"] == pytest.approx(100)

    menor = client.put(
        f"/maestros/ubicaciones/{ubicacion['id']}",
        json={"rack": "Z10", "modulo": 2, "nivel": 3, "capacidad_m3": 0.01, "capacidad_kg": 100},
        headers=admin_headers,
    )
    assert menor.status_code == 400
    assert menor.json()["detail"]["code"] == "capacidad_menor_ocupacion"

    valida = client.put(
        f"/maestros/ubicaciones/{ubicacion['id']}",
        json={"rack": "Z10", "modulo": 2, "nivel": 3, "capacidad_m3": 0.1, "capacidad_kg": 100},
        headers=admin_headers,
    )
    assert valida.status_code == 200
    assert valida.json()["capacidad_m3"] == pytest.approx(0.1)


def test_cuarentena_solo_permite_cambiar_capacidades(client, admin_headers, cuarentena_id):
    renombrar = client.put(
        f"/maestros/ubicaciones/{cuarentena_id}",
        json={"rack": "OTRO", "modulo": 0, "nivel": 0, "capacidad_m3": 100, "capacidad_kg": 100},
        headers=admin_headers,
    )
    assert renombrar.status_code == 400

    cambiar_capacidad = client.put(
        f"/maestros/ubicaciones/{cuarentena_id}",
        json={
            "rack": "CUARENTENA",
            "modulo": 0,
            "nivel": 0,
            "capacidad_m3": 500,
            "capacidad_kg": 500,
        },
        headers=admin_headers,
    )
    assert cambiar_capacidad.status_code == 200
    assert cambiar_capacidad.json()["capacidad_m3"] == pytest.approx(500)


# ---------------------------------------------------------
# VEHICULOS
# ---------------------------------------------------------
def test_vehiculos_crud_y_validaciones(client, admin_headers):
    creado = client.post(
        "/maestros/vehiculos",
        json={"tipo": "camion", "matricula": "abc-123", "marca_modelo": "Volvo FH"},
        headers=admin_headers,
    )
    assert creado.status_code == 201
    vehiculo = creado.json()
    assert vehiculo["matricula"] == "ABC-123"

    duplicado = client.post(
        "/maestros/vehiculos",
        json={"tipo": "camion", "matricula": "ABC-123", "marca_modelo": "Otro"},
        headers=admin_headers,
    )
    assert duplicado.status_code == 400

    tipo_invalido = client.post(
        "/maestros/vehiculos",
        json={"tipo": "barco", "matricula": "XYZ-999", "marca_modelo": "N/A"},
        headers=admin_headers,
    )
    assert tipo_invalido.status_code == 422

    listado = client.get(
        "/maestros/vehiculos",
        params={"tipo": "camion"},
        headers=admin_headers,
    )
    assert len(listado.json()) == 1

    actualizado = client.put(
        f"/maestros/vehiculos/{vehiculo['id']}",
        json={"tipo": "furgoneta", "matricula": "abc-123", "marca_modelo": "Ford Transit"},
        headers=admin_headers,
    )
    assert actualizado.status_code == 200
    assert actualizado.json()["tipo"] == "furgoneta"
