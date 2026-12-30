from datetime import date, timedelta

import pytest

from app.models.models import Inventario, PedidoEgresoAsignacion


@pytest.fixture
def escenario(crear_entidad, crear_producto, crear_ubicacion, agregar_stock, cuarentena_id):
    proveedor_id = crear_entidad(roles=["proveedor"], nombre="Proveedor Egreso")
    consignatario_id = crear_entidad(roles=["consignatario"], nombre="Consignatario Egreso")
    producto_id = crear_producto(proveedor_id, codigo="EGR-1")
    ubicacion_id = crear_ubicacion(capacidad_m3=100, capacidad_kg=100)
    agregar_stock(producto_id, ubicacion_id, 5)
    agregar_stock(producto_id, cuarentena_id, 5)
    return {
        "proveedor_id": proveedor_id,
        "consignatario_id": consignatario_id,
        "producto_id": producto_id,
        "ubicacion_id": ubicacion_id,
        "cuarentena_id": cuarentena_id,
    }


def _payload(escenario, cantidad, factura="FAC-EGR", remision="REM-EGR", fecha=None):
    return {
        "nro_factura": factura,
        "nro_remision": remision,
        "consignatario_id": escenario["consignatario_id"],
        "fecha_despacho_requerida": (fecha or (date.today() + timedelta(days=1))).isoformat(),
        "detalles": [{"producto_id": escenario["producto_id"], "cantidad": cantidad}],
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


def test_crear_pedido_validaciones(client, admin_headers, escenario):
    sin_documento = client.post(
        "/egresos/",
        json=_payload(escenario, 1, factura=None, remision=""),
        headers=admin_headers,
    )
    assert sin_documento.status_code == 422

    fecha_pasada = client.post(
        "/egresos/",
        json=_payload(escenario, 1, fecha=date.today() - timedelta(days=1)),
        headers=admin_headers,
    )
    assert fecha_pasada.status_code == 400
    assert "anterior" in fecha_pasada.json()["detail"].lower()

    sin_stock = client.post(
        "/egresos/",
        json=_payload(escenario, 11),
        headers=admin_headers,
    )
    assert sin_stock.status_code == 400
    assert "stock insuficiente" in sin_stock.json()["detail"].lower()


def test_pedido_asigna_fifo_priorizando_no_cuarentena(
    client, admin_headers, escenario, session_factory
):
    response = client.post(
        "/egresos/",
        json=_payload(escenario, 3),
        headers=admin_headers,
    )
    assert response.status_code == 201
    pedido = response.json()
    assert pedido["status"] == "pendiente"
    assert pedido["detalles"][0]["cantidad"] == 3
    asignaciones = pedido["detalles"][0]["asignaciones"]
    assert len(asignaciones) == 1
    assert asignaciones[0]["ubicacion_id"] == escenario["ubicacion_id"]
    assert asignaciones[0]["cantidad"] == 3

    assert _stock_en(session_factory, escenario["producto_id"], escenario["ubicacion_id"]) == 2
    assert _stock_en(session_factory, escenario["producto_id"], escenario["cuarentena_id"]) == 5

    detalle = client.get(f"/egresos/{pedido['id']}", headers=admin_headers)
    assert detalle.status_code == 200
    assert detalle.json()["detalles"][0]["asignaciones"][0]["ubicacion_id"] == escenario["ubicacion_id"]


def test_cambios_de_estado(client, admin_headers, escenario):
    pedido = client.post(
        "/egresos/",
        json=_payload(escenario, 2),
        headers=admin_headers,
    ).json()

    directo_entregado = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={"nuevo_status": "entregado"},
        headers=admin_headers,
    )
    assert directo_entregado.status_code == 400

    procesado = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={"nuevo_status": "procesado"},
        headers=admin_headers,
    )
    assert procesado.status_code == 200
    assert procesado.json()["status"] == "procesado"

    entregado = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={"nuevo_status": "entregado"},
        headers=admin_headers,
    )
    assert entregado.status_code == 200
    assert entregado.json()["status"] == "entregado"

    repetido = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={"nuevo_status": "procesado"},
        headers=admin_headers,
    )
    assert repetido.status_code == 400

    estado_invalido = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={"nuevo_status": "cancelado"},
        headers=admin_headers,
    )
    assert estado_invalido.status_code == 422


def test_eliminar_pedido_pendiente_devuelve_stock(
    client, admin_headers, escenario, session_factory
):
    pedido = client.post(
        "/egresos/",
        json=_payload(escenario, 2),
        headers=admin_headers,
    ).json()
    assert _stock_en(session_factory, escenario["producto_id"], escenario["ubicacion_id"]) == 3

    response = client.delete(f"/egresos/{pedido['id']}", headers=admin_headers)
    assert response.status_code == 204
    assert _stock_en(session_factory, escenario["producto_id"], escenario["ubicacion_id"]) == 5

    inexistente = client.get(f"/egresos/{pedido['id']}", headers=admin_headers)
    assert inexistente.status_code == 404


def test_preparar_cantidad_parcial_devuelve_excedente(
    client, admin_headers, escenario, session_factory
):
    pedido = client.post(
        "/egresos/",
        json=_payload(escenario, 3),
        headers=admin_headers,
    ).json()
    detalle_id = pedido["detalles"][0]["id"]
    assert _stock_en(session_factory, escenario["producto_id"], escenario["ubicacion_id"]) == 2

    response = client.patch(
        f"/egresos/{pedido['id']}/status",
        json={
            "nuevo_status": "procesado",
            "detalles_preparados": [{"id": detalle_id, "cantidad": 1}],
        },
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "procesado"
    assert data["detalles"][0]["cantidad"] == 1
    assert data["detalles"][0]["asignaciones"][0]["cantidad"] == 1
    assert _stock_en(session_factory, escenario["producto_id"], escenario["ubicacion_id"]) == 4

    with session_factory() as session:
        asignacion = session.query(PedidoEgresoAsignacion).one()
        assert asignacion.cantidad == 1


def test_listado_y_reporte_egresos(
    client, admin_headers, escenario, session_factory
):
    client.post(
        "/egresos/",
        json=_payload(escenario, 3, factura="FAC-EGR-REP"),
        headers=admin_headers,
    )

    listado = client.get(
        "/egresos/",
        params={"q": "FAC-EGR-REP"},
        headers=admin_headers,
    )
    assert listado.status_code == 200
    assert listado.json()["total"] == 1

    reporte = client.get(
        "/egresos/reporte",
        params={"nro_factura": "FAC-EGR-REP"},
        headers=admin_headers,
    )
    assert reporte.status_code == 200
    data = reporte.json()
    assert data["total"] == 1
    assert data["totales"]["cantidad"] == 3
    assert data["totales"]["volumen"] == pytest.approx(0.003)
    assert data["totales"]["peso"] == pytest.approx(6)
    assert data["items"][0]["consignatario_nombre"] == "Consignatario Egreso"
