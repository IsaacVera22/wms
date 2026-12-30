def test_login_ok(client):
    response = client.post("/auth/login", json={"username": "admin", "password": "admin"})
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["username"] == "admin"
    assert data["user"]["rol"] == "admin"


def test_login_password_incorrecta(client):
    response = client.post("/auth/login", json={"username": "admin", "password": "incorrecta"})
    assert response.status_code == 401
    assert "incorrectos" in response.json()["detail"]


def test_login_usuario_inactivo(client, crear_usuario):
    crear_usuario(username="inactivo", password="secreto", activo=False)
    response = client.post("/auth/login", json={"username": "inactivo", "password": "secreto"})
    assert response.status_code == 403
    assert "desactivado" in response.json()["detail"]


def test_me_con_token(client, admin_headers):
    response = client.get("/auth/me", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["username"] == "admin"


def test_me_sin_token(client):
    response = client.get("/auth/me")
    assert response.status_code == 401
