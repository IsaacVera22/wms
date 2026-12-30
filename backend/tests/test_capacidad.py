from datetime import date, timedelta
from decimal import Decimal

import pytest
from fastapi import HTTPException

from app.models.models import Producto, Ubicacion
from app.services import capacidad_service


@pytest.fixture
def escenario(crear_entidad, crear_producto, crear_ubicacion, agregar_stock):
    proveedor_id = crear_entidad(roles=["proveedor"])
    consignatario_id = crear_entidad(roles=["consignatario"])
    producto_id = crear_producto(proveedor_id)
    ubicacion_id = crear_ubicacion(capacidad_m3=1, capacidad_kg=1000)
    return {
        "proveedor_id": proveedor_id,
        "consignatario_id": consignatario_id,
        "producto_id": producto_id,
        "ubicacion_id": ubicacion_id,
    }


def test_ocupacion_incluye_inventario_y_reservas_pendientes(
    client, admin_headers, escenario, agregar_stock, session_factory
):
    agregar_stock(escenario["producto_id"], escenario["ubicacion_id"], 5)

    pedido = client.post(
        "/egresos/",
        json={
            "nro_factura": "FAC-CAP",
            "consignatario_id": escenario["consignatario_id"],
            "fecha_despacho_requerida": (date.today() + timedelta(days=1)).isoformat(),
            "detalles": [{"producto_id": escenario["producto_id"], "cantidad": 2}],
        },
        headers=admin_headers,
    )
    assert pedido.status_code == 201

    with session_factory() as session:
        m3, kg = capacidad_service.calcular_ocupacion_ubicacion(
            session, escenario["ubicacion_id"]
        )
    assert float(m3) == pytest.approx(0.005)
    assert float(kg) == pytest.approx(10)


def test_construir_capacidad_out_redondea_y_limita_disponible():
    ubicacion = Ubicacion(
        id=1,
        rack="A",
        modulo=1,
        nivel=1,
        capacidad_m3=Decimal("1"),
        capacidad_kg=Decimal("100"),
    )

    result = capacidad_service.construir_capacidad_out(
        ubicacion, Decimal("1.2"), Decimal("150")
    )
    assert result["ocupado_m3"] == pytest.approx(1.2)
    assert result["disponible_m3"] == 0
    assert result["disponible_kg"] == 0

    dentro = capacidad_service.construir_capacidad_out(
        ubicacion, Decimal("1.2345678"), Decimal("50.5")
    )
    assert dentro["ocupado_m3"] == pytest.approx(1.234568)
    assert dentro["disponible_m3"] == 0
    assert dentro["ocupado_kg"] == pytest.approx(50.5)
    assert dentro["disponible_kg"] == pytest.approx(49.5)


def test_validar_capacidad_ubicacion_ok_y_exceso(session_factory, escenario):
    with session_factory() as session:
        ubicacion = session.get(Ubicacion, escenario["ubicacion_id"])
        capacidad_service.validar_capacidad_ubicacion(
            session, ubicacion, Decimal("0.5"), Decimal("500")
        )

        with pytest.raises(HTTPException) as exc:
            capacidad_service.validar_capacidad_ubicacion(
                session, ubicacion, Decimal("2"), Decimal("2000")
            )
    assert exc.value.status_code == 400
    detail = exc.value.detail
    assert "Capacidad insuficiente" in detail
    assert "Volumen" in detail
    assert "Peso" in detail


def test_validar_capacidad_no_menor_ocupacion(
    escenario, agregar_stock, session_factory
):
    agregar_stock(escenario["producto_id"], escenario["ubicacion_id"], 50)

    with session_factory() as session:
        ubicacion = session.get(Ubicacion, escenario["ubicacion_id"])
        capacidad_service.validar_capacidad_no_menor_ocupacion(
            session, ubicacion, 0.05, 100
        )

        with pytest.raises(HTTPException) as exc:
            capacidad_service.validar_capacidad_no_menor_ocupacion(
                session, ubicacion, 0.01, 1000
            )
    assert exc.value.status_code == 400
    assert exc.value.detail["code"] == "capacidad_menor_ocupacion"
    assert exc.value.detail["ocupado_m3"] == pytest.approx(0.05)
    assert exc.value.detail["ocupado_kg"] == pytest.approx(100)


def test_validar_edicion_producto(escenario, agregar_stock, session_factory):
    agregar_stock(escenario["producto_id"], escenario["ubicacion_id"], 5)

    with session_factory() as session:
        ubicacion = session.get(Ubicacion, escenario["ubicacion_id"])
        ubicacion.capacidad_m3 = 0.01
        session.commit()

        producto = session.get(Producto, escenario["producto_id"])
        capacidad_service.validar_edicion_producto(session, producto, 10, 10, 10, 2)

        with pytest.raises(HTTPException) as exc:
            capacidad_service.validar_edicion_producto(session, producto, 20, 20, 20, 2)
    assert exc.value.status_code == 400
    assert exc.value.detail["code"] == "capacidad_producto"
    assert exc.value.detail["ubicaciones"][0]["ubicacion_id"] == escenario["ubicacion_id"]


def test_mensaje_exceso_capacidad():
    assert capacidad_service.mensaje_exceso_capacidad(
        "A-1-1", Decimal("1"), Decimal("10"), Decimal("2"), Decimal("20")
    ) is None

    mensaje = capacidad_service.mensaje_exceso_capacidad(
        "A-1-1", Decimal("3"), Decimal("30"), Decimal("2"), Decimal("20")
    )
    assert mensaje is not None
    assert "A-1-1" in mensaje
    assert "Volumen" in mensaje
    assert "Peso" in mensaje


def test_endpoints_de_capacidad(client, admin_headers, escenario, agregar_stock, cuarentena_id):
    agregar_stock(escenario["producto_id"], escenario["ubicacion_id"], 4)

    response = client.get(
        f"/maestros/ubicaciones/{escenario['ubicacion_id']}/capacidad",
        headers=admin_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["capacidad_m3"] == pytest.approx(1)
    assert data["ocupado_m3"] == pytest.approx(0.004)
    assert data["ocupado_kg"] == pytest.approx(8)
    assert data["disponible_m3"] == pytest.approx(0.996)

    cuarentena = client.get("/ingresos/cuarentena/capacidad", headers=admin_headers)
    assert cuarentena.status_code == 200
    assert cuarentena.json()["id"] == cuarentena_id
    assert cuarentena.json()["es_cuarentena"] is True
