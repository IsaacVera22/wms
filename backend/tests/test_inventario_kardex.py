from datetime import date, timedelta

import pytest


@pytest.fixture
def movimiento(client, admin_headers, crear_entidad, crear_producto):
    proveedor_id = crear_entidad(roles=["proveedor"], nombre="Proveedor Stock")
    consignatario_id = crear_entidad(roles=["consignatario"], nombre="Consignatario Stock")
    producto_id = crear_producto(proveedor_id, codigo="INV-1")

    ingreso = client.post(
        "/ingresos",
        json={
            "proveedor_id": proveedor_id,
            "nro_factura": "FAC-INV",
            "detalles": [{"producto_id": producto_id, "cantidad": 10}],
        },
        headers=admin_headers,
    )
    assert ingreso.status_code == 201

    egreso = client.post(
        "/egresos/",
        json={
            "nro_factura": "FAC-EGR",
            "consignatario_id": consignatario_id,
            "fecha_despacho_requerida": (date.today() + timedelta(days=1)).isoformat(),
            "detalles": [{"producto_id": producto_id, "cantidad": 4}],
        },
        headers=admin_headers,
    )
    assert egreso.status_code == 201
    return {
        "proveedor_id": proveedor_id,
        "consignatario_id": consignatario_id,
        "producto_id": producto_id,
    }


def test_stock_resumen(client, admin_headers, movimiento):
    response = client.get(
        "/stock/resumen",
        params={"busqueda": "INV-1"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    item = data["items"][0]
    assert item["codigo"] == "INV-1"
    assert item["proveedor"] == "Proveedor Stock"
    assert item["cantidad"] == 6
    assert item["volumen_m3"] == pytest.approx(0.001)
    assert item["peso_kg"] == pytest.approx(2)


def test_stock_detalle(client, admin_headers, movimiento):
    response = client.get(
        "/stock/detalle",
        params={"busqueda": "INV-1"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    item = data["items"][0]
    assert item["ubicacion"] == "CUARENTENA-0-0"
    assert item["cantidad"] == 6
    assert item["volumen_m3"] == pytest.approx(0.001)
    assert item["peso_kg"] == pytest.approx(2)


def test_kardex_saldos_acumulados(client, admin_headers, movimiento):
    response = client.get(
        "/kardex",
        params={"codigo": "INV-1"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 2
    items = data["items"]
    assert [i["tipo"] for i in items] == ["ingreso", "egreso"]
    assert [i["cantidad"] for i in items] == [10, -4]
    assert [i["saldo"] for i in items] == [10, 6]
    assert items[0]["factura_ingreso"] == "FAC-INV"
    assert items[1]["factura_egreso"] == "FAC-EGR"


def test_kardex_requiere_codigo(client, admin_headers):
    response = client.get("/kardex", headers=admin_headers)
    assert response.status_code == 422
