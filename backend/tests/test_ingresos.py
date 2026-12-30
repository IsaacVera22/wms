import pytest

from app.models.models import Ingreso, Inventario


def _payload(proveedor_id, producto_id, cantidad, factura="FAC-1", remision="REM-1"):
    return {
        "proveedor_id": proveedor_id,
        "nro_factura": factura,
        "nro_remision": remision,
        "detalles": [{"producto_id": producto_id, "cantidad": cantidad}],
    }


def test_ingreso_exige_factura_o_remision(client, admin_headers, crear_entidad, crear_producto):
    proveedor_id = crear_entidad(roles=["proveedor"])
    producto_id = crear_producto(proveedor_id)

    response = client.post(
        "/ingresos",
        json=_payload(proveedor_id, producto_id, 1, factura=None, remision="   "),
        headers=admin_headers,
    )
    assert response.status_code == 422


def test_ingreso_suma_stock_en_cuarentena(
    client, admin_headers, crear_entidad, crear_producto, cuarentena_id, session_factory
):
    proveedor_id = crear_entidad(roles=["proveedor"])
    producto_id = crear_producto(proveedor_id)

    response = client.post(
        "/ingresos",
        json=_payload(proveedor_id, producto_id, 5),
        headers=admin_headers,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["detalles"][0]["cantidad"] == 5
    assert data["detalles"][0]["volumen_total_m3"] == pytest.approx(0.005)
    assert data["detalles"][0]["peso_total_kg"] == pytest.approx(10)

    with session_factory() as session:
        stock = (
            session.query(Inventario)
            .filter(
                Inventario.producto_id == producto_id,
                Inventario.ubicacion_id == cuarentena_id,
            )
            .one()
        )
        assert stock.cantidad == 5

    capacidad = client.get("/ingresos/cuarentena/capacidad", headers=admin_headers)
    assert capacidad.status_code == 200
    assert capacidad.json()["es_cuarentena"] is True
    assert capacidad.json()["ocupado_m3"] == pytest.approx(0.005)
    assert capacidad.json()["ocupado_kg"] == pytest.approx(10)

    listado = client.get("/ingresos", headers=admin_headers)
    assert len(listado.json()) == 1


def test_ingreso_valida_capacidad_de_cuarentena(
    client, admin_headers, crear_entidad, crear_producto, cuarentena_id, fijar_capacidad, session_factory
):
    proveedor_id = crear_entidad(roles=["proveedor"])
    producto_id = crear_producto(proveedor_id)
    fijar_capacidad(cuarentena_id, capacidad_m3=0.003)

    response = client.post(
        "/ingresos",
        json=_payload(proveedor_id, producto_id, 5),
        headers=admin_headers,
    )
    assert response.status_code == 400
    assert "Capacidad insuficiente" in response.json()["detail"]
    assert "CUARENTENA-0-0" in response.json()["detail"]

    with session_factory() as session:
        assert session.query(Ingreso).count() == 0


def test_ingreso_producto_inexistente(client, admin_headers, crear_entidad):
    proveedor_id = crear_entidad(roles=["proveedor"])
    response = client.post(
        "/ingresos",
        json=_payload(proveedor_id, 9999, 1),
        headers=admin_headers,
    )
    assert response.status_code == 404


def test_reporte_ingresos_totales_y_filtros(
    client, admin_headers, crear_entidad, crear_producto
):
    proveedor_id = crear_entidad(roles=["proveedor"], nombre="Proveedor Reporte")
    producto_id = crear_producto(proveedor_id, codigo="ING-REP")

    client.post(
        "/ingresos",
        json=_payload(proveedor_id, producto_id, 3, factura="FAC-REP"),
        headers=admin_headers,
    )

    response = client.get(
        "/ingresos/reporte",
        params={"nro_factura": "FAC-REP"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["totales"]["cantidad"] == 3
    assert data["totales"]["volumen"] == pytest.approx(0.003)
    assert data["totales"]["peso"] == pytest.approx(6)
    assert data["items"][0]["codigo"] == "ING-REP"
    assert data["items"][0]["proveedor_nombre"] == "Proveedor Reporte"
