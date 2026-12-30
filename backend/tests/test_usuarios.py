import pytest

from app.models.models import Usuario


def _payload(username="nuevo", password="secreto", rol="usuario"):
    return {
        "nombre": "Nuevo",
        "apellido": "Usuario",
        "username": username,
        "password": password,
        "confirm_password": password,
        "rol": rol,
        "activo": True,
    }


def test_gestion_usuarios_requiere_admin(client, usuario_headers):
    response = client.get("/usuarios", headers=usuario_headers)
    assert response.status_code == 403
    assert "administradores" in response.json()["detail"].lower()


def test_admin_lista_y_crea_usuarios(client, admin_headers):
    response = client.get("/usuarios", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["total"] == 1

    creado = client.post("/usuarios", json=_payload(), headers=admin_headers)
    assert creado.status_code == 201
    assert creado.json()["username"] == "nuevo"
    assert creado.json()["rol"] == "usuario"
    assert "password_hash" not in creado.json()

    duplicado = client.post("/usuarios", json=_payload(), headers=admin_headers)
    assert duplicado.status_code == 400
    assert "en uso" in duplicado.json()["detail"]


def test_crear_usuario_password_no_coincide(client, admin_headers):
    payload = _payload()
    payload["confirm_password"] = "otra"
    response = client.post("/usuarios", json=payload, headers=admin_headers)
    assert response.status_code == 422


def test_admin_no_puede_desactivarse_ni_quitarse_admin(client, admin_headers, session_factory):
    with session_factory() as session:
        admin_id = session.query(Usuario).filter(Usuario.username == "admin").one().id

    desactivar = client.put(
        f"/usuarios/{admin_id}",
        json={"activo": False},
        headers=admin_headers,
    )
    assert desactivar.status_code == 403

    quitar_rol = client.put(
        f"/usuarios/{admin_id}",
        json={"rol": "usuario"},
        headers=admin_headers,
    )
    assert quitar_rol.status_code == 403


def test_cambiar_estado_otro_usuario(client, admin_headers, crear_usuario):
    usuario_id = crear_usuario(username="objetivo", password="clave")
    response = client.patch(
        f"/usuarios/{usuario_id}/estado",
        params={"activo": False},
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["activo"] is False

    login = client.post("/auth/login", json={"username": "objetivo", "password": "clave"})
    assert login.status_code == 403


def test_actualizar_usuario_cambia_password(client, admin_headers, crear_usuario):
    usuario_id = crear_usuario(username="cambia", password="vieja")
    response = client.put(
        f"/usuarios/{usuario_id}",
        json={"password": "nueva", "nombre": "Editado"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["nombre"] == "Editado"

    assert client.post("/auth/login", json={"username": "cambia", "password": "vieja"}).status_code == 401
    assert client.post("/auth/login", json={"username": "cambia", "password": "nueva"}).status_code == 200
