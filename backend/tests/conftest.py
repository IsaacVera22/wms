import itertools
import os

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

DEFAULT_TEST_DATABASE_URL = (
    "postgresql+psycopg://postgres:postgres@localhost:5432/wms_test"
)
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", DEFAULT_TEST_DATABASE_URL)

_db_name = make_url(TEST_DATABASE_URL).database or ""
if not _db_name.endswith("_test"):
    raise RuntimeError(
        "Las pruebas requieren una base de datos de test cuyo nombre termine en '_test'. "
        f"TEST_DATABASE_URL apunta a '{_db_name}'."
    )

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "480")

from fastapi.testclient import TestClient  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.models.models import (  # noqa: E402
    Entidad,
    Inventario,
    Producto,
    RolEntidad,
    Ubicacion,
    Usuario,
)
from main import app  # noqa: E402

_secuencia = itertools.count(1)
_TABLAS = ", ".join(tabla.name for tabla in Base.metadata.sorted_tables)


def _sembrar(session_factory, admin_password_hash: str) -> None:
    with session_factory() as session:
        session.add_all([
            RolEntidad(nombre="proveedor"),
            RolEntidad(nombre="transporte"),
            RolEntidad(nombre="chofer"),
            RolEntidad(nombre="consignatario"),
        ])
        session.add(Usuario(
            nombre="Administrador",
            apellido="1",
            username="admin",
            password_hash=admin_password_hash,
            rol="admin",
            activo=True,
        ))
        session.add(Ubicacion(
            rack="CUARENTENA",
            modulo=0,
            nivel=0,
            capacidad_m3=999999,
            capacidad_kg=999999,
            es_cuarentena=True,
        ))
        session.commit()


@pytest.fixture(scope="session")
def engine():
    test_engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    yield test_engine
    test_engine.dispose()


@pytest.fixture(scope="session")
def session_factory(engine):
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="session", autouse=True)
def _crear_esquema(engine):
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture(scope="session")
def admin_password_hash():
    return hash_password("admin")


@pytest.fixture(autouse=True)
def _bd_limpia(engine, session_factory, admin_password_hash):
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE TABLE {_TABLAS} RESTART IDENTITY CASCADE"))
    _sembrar(session_factory, admin_password_hash)
    yield


@pytest.fixture
def client(session_factory):
    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    try:
        yield test_client
    finally:
        test_client.close()
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture
def login(client):
    def _login(username="admin", password="admin"):
        response = client.post(
            "/auth/login",
            json={"username": username, "password": password},
        )
        assert response.status_code == 200, response.text
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _login


@pytest.fixture
def admin_headers(login):
    return login("admin", "admin")


@pytest.fixture
def crear_entidad(session_factory):
    def _crear(roles=("proveedor",), ruc=None, nombre="Entidad Test", activo=True, **extra):
        numero = next(_secuencia)
        with session_factory() as session:
            roles_db = (
                session.query(RolEntidad)
                .filter(RolEntidad.nombre.in_([r.lower() for r in roles]))
                .all()
            )
            entidad = Entidad(
                ruc_ci=ruc or f"RUC-{numero}",
                razon_social_nombre=nombre,
                activo=activo,
                **extra,
            )
            entidad.roles = roles_db
            session.add(entidad)
            session.commit()
            session.refresh(entidad)
            return entidad.id

    return _crear


@pytest.fixture
def crear_usuario(session_factory):
    def _crear(username=None, password="user", rol="usuario", activo=True):
        numero = next(_secuencia)
        username = username or f"user{numero}"
        with session_factory() as session:
            usuario = Usuario(
                nombre="Usuario",
                apellido=str(numero),
                username=username,
                password_hash=hash_password(password),
                rol=rol,
                activo=activo,
            )
            session.add(usuario)
            session.commit()
            session.refresh(usuario)
            return usuario.id

    return _crear


@pytest.fixture
def usuario_headers(client, crear_usuario, login):
    crear_usuario(username="operador", password="operador", rol="usuario")
    return login("operador", "operador")


@pytest.fixture
def crear_producto(session_factory):
    def _crear(
        proveedor_id,
        codigo=None,
        descripcion="Producto test",
        alto_cm=10,
        largo_cm=10,
        ancho_cm=10,
        peso_kg=2,
    ):
        numero = next(_secuencia)
        with session_factory() as session:
            producto = Producto(
                proveedor_id=proveedor_id,
                codigo=codigo or f"SKU-{numero}",
                descripcion=descripcion,
                alto_cm=alto_cm,
                largo_cm=largo_cm,
                ancho_cm=ancho_cm,
                peso_kg=peso_kg,
            )
            session.add(producto)
            session.commit()
            session.refresh(producto)
            return producto.id

    return _crear


@pytest.fixture
def crear_ubicacion(session_factory):
    def _crear(rack=None, modulo=1, nivel=1, capacidad_m3=100, capacidad_kg=100):
        numero = next(_secuencia)
        with session_factory() as session:
            ubicacion = Ubicacion(
                rack=rack or f"R{numero}",
                modulo=modulo,
                nivel=nivel,
                capacidad_m3=capacidad_m3,
                capacidad_kg=capacidad_kg,
            )
            session.add(ubicacion)
            session.commit()
            session.refresh(ubicacion)
            return ubicacion.id

    return _crear


@pytest.fixture
def agregar_stock(session_factory):
    def _agregar(producto_id, ubicacion_id, cantidad):
        with session_factory() as session:
            fila = (
                session.query(Inventario)
                .filter(
                    Inventario.producto_id == producto_id,
                    Inventario.ubicacion_id == ubicacion_id,
                )
                .first()
            )
            if fila:
                fila.cantidad += cantidad
            else:
                session.add(Inventario(
                    producto_id=producto_id,
                    ubicacion_id=ubicacion_id,
                    cantidad=cantidad,
                ))
            session.commit()

    return _agregar


@pytest.fixture
def cuarentena_id(session_factory):
    with session_factory() as session:
        ubicacion = (
            session.query(Ubicacion)
            .filter(Ubicacion.es_cuarentena.is_(True))
            .first()
        )
        return ubicacion.id


@pytest.fixture
def fijar_capacidad(session_factory):
    def _fijar(ubicacion_id, capacidad_m3=None, capacidad_kg=None):
        with session_factory() as session:
            ubicacion = session.get(Ubicacion, ubicacion_id)
            if capacidad_m3 is not None:
                ubicacion.capacidad_m3 = capacidad_m3
            if capacidad_kg is not None:
                ubicacion.capacidad_kg = capacidad_kg
            session.commit()

    return _fijar
