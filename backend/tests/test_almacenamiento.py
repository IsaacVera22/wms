import pytest

from app.models.models import Inventario


@pytest.fixture
def escenario(crear_entidad, crear_producto, crear_ubicacion, agregar_stock, cuarentena_id):
    proveedor_id = crear_entidad(roles=["proveedor"], nombre="Proveedor Almacen")
    producto_id = crear_producto(proveedor_id, codigo="TRF-1")
    destino_id = crear_ubicacion(capacidad_m3=100, capacidad_kg=100)
    agregar_stock(producto_id, cuarentena_id, 10)
    return {
        "proveedor_id": proveedor_id,
        "producto_id": producto_id,
        "destino_id": destino_id,
        "cuarentena_id": cuarentena_id,
    }


def _stock_en(session_factory, producto_id, ubicacion_id):
    with session_factory() as session:
        fila = (
            session.query(Inventario)
            .filter(
                Inventario.producto_id == producto_id,
                Inventario.ubicacion_id == ubicacion_id,
            )
            .first()
        )
        return fila.cantidad if fila else 0


def test_inventario_paginado_y_totales(client, admin_headers, escenario):
    response = client.get(
        "/almacenamiento/inventario",
        params={"codigo": "trf-1"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["totales"]["cantidad"] == 10
    assert data["totales"]["peso_kg"] == pytest.approx(20)
    assert data["totales"]["volumen_m3"] == pytest.approx(0.01)
    assert data["items"][0]["producto"]["codigo"] == "TRF-1"


def test_listar_ubicaciones_con_ocupacion(client, admin_headers, escenario):
    response = client.get("/almacenamiento/ubicaciones", headers=admin_headers)
    assert response.status_code == 200
    por_id = {u["id"]: u for u in response.json()}
    cuarentena = por_id[escenario["cuarentena_id"]]
    assert cuarentena["ocupado_m3"] == pytest.approx(0.01)
    assert cuarentena["ocupado_kg"] == pytest.approx(20)
    assert cuarentena["es_cuarentena"] is True


def test_transferencia_simple_mueve_stock(
    client, admin_headers, escenario, session_factory
):
    response = client.post(
        "/almacenamiento/transferencia",
        json={
            "ubicacion_origen_id": escenario["cuarentena_id"],
            "ubicacion_destino_id": escenario["destino_id"],
            "proveedor_id": escenario["proveedor_id"],
            "producto_id": escenario["producto_id"],
            "cantidad": 4,
        },
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["status"] == "success"

    assert _stock_en(session_factory, escenario["producto_id"], escenario["cuarentena_id"]) == 6
    assert _stock_en(session_factory, escenario["producto_id"], escenario["destino_id"]) == 4

    total = client.get(
        "/almacenamiento/inventario",
        params={"codigo": "TRF-1"},
        headers=admin_headers,
    )
    assert total.json()["totales"]["cantidad"] == 10


def test_transferencia_validaciones(client, admin_headers, escenario, crear_ubicacion, session_factory):
    base = {
        "ubicacion_origen_id": escenario["cuarentena_id"],
        "ubicacion_destino_id": escenario["destino_id"],
        "proveedor_id": escenario["proveedor_id"],
        "producto_id": escenario["producto_id"],
        "cantidad": 4,
    }

    mismo_destino = client.post(
        "/almacenamiento/transferencia",
        json={**base, "ubicacion_destino_id": escenario["cuarentena_id"]},
        headers=admin_headers,
    )
    assert mismo_destino.status_code == 400

    sin_stock = client.post(
        "/almacenamiento/transferencia",
        json={**base, "cantidad": 50},
        headers=admin_headers,
    )
    assert sin_stock.status_code == 400
    assert "insuficiente" in sin_stock.json()["detail"].lower()

    destino_pequeno = crear_ubicacion(capacidad_m3=0.002, capacidad_kg=100)
    sin_capacidad = client.post(
        "/almacenamiento/transferencia",
        json={**base, "ubicacion_destino_id": destino_pequeno},
        headers=admin_headers,
    )
    assert sin_capacidad.status_code == 400
    assert "Capacidad insuficiente" in sin_capacidad.json()["detail"]

    destino_inexistente = client.post(
        "/almacenamiento/transferencia",
        json={**base, "cantidad": 1, "ubicacion_destino_id": 9999},
        headers=admin_headers,
    )
    assert destino_inexistente.status_code == 404

    assert _stock_en(session_factory, escenario["producto_id"], escenario["cuarentena_id"]) == 10


def test_transferencias_bulk_aplica_validas_y_rechaza_invalidas(
    client, admin_headers, escenario, session_factory
):
    response = client.post(
        "/almacenamiento/transferencias/bulk",
        json={
            "items": [
                {
                    "ubicacion_origen_id": escenario["cuarentena_id"],
                    "ubicacion_destino_id": escenario["destino_id"],
                    "proveedor_id": escenario["proveedor_id"],
                    "codigo": "trf-1",
                    "cantidad": 2,
                },
                {
                    "ubicacion_origen_id": escenario["cuarentena_id"],
                    "ubicacion_destino_id": escenario["destino_id"],
                    "proveedor_id": escenario["proveedor_id"],
                    "codigo": "TRF-1",
                    "cantidad": 0,
                },
                {
                    "ubicacion_origen_id": escenario["cuarentena_id"],
                    "ubicacion_destino_id": escenario["destino_id"],
                    "proveedor_id": escenario["proveedor_id"],
                    "codigo": "NO-EXISTE",
                    "cantidad": 1,
                },
            ]
        },
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["transferidas"] == 1
    assert [r["fila"] for r in data["rechazadas"]] == [2, 3]
    assert "Cantidad" in data["rechazadas"][0]["motivo"]
    assert "no encontrado" in data["rechazadas"][1]["motivo"].lower()

    assert _stock_en(session_factory, escenario["producto_id"], escenario["cuarentena_id"]) == 8
    assert _stock_en(session_factory, escenario["producto_id"], escenario["destino_id"]) == 2
