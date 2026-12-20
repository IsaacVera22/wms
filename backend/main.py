from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.database import engine, SessionLocal, init_demo_users, init_demo_data, Base
from app.routers import auth, maestros, ingresos, almacenamiento, egresos, usuarios, inventario, kardex
from app.models.models import Ubicacion

def inicializar_ubicacion_cuarentena(db):
    try:
        cuarentena = db.query(Ubicacion).filter(
            Ubicacion.rack == "CUARENTENA",
            Ubicacion.modulo == 0,
            Ubicacion.nivel == 0,
        ).first()

        if not cuarentena:
            cuarentena = Ubicacion(
                rack="CUARENTENA",
                modulo=0,
                nivel=0,
                capacidad_m3=999999,
                capacidad_kg=999999,
                es_cuarentena=True,
            )
            db.add(cuarentena)
            db.flush()

        cuarentena.es_cuarentena = True

        # Solo CUARENTENA-0-0 puede ser de tipo cuarentena.
        db.query(Ubicacion).filter(
            Ubicacion.id != cuarentena.id,
            Ubicacion.es_cuarentena == True,
        ).update({Ubicacion.es_cuarentena: False}, synchronize_session=False)

        db.commit()
        print("Ubicacion por defecto 'CUARENTENA-0-0' lista.")
    except Exception as e:
        db.rollback()
        print(f"Error al inicializar la ubicacion de cuarentena: {e}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        init_demo_users(db)
        init_demo_data(db)
        inicializar_ubicacion_cuarentena(db)
        print("Ubicaciones, usuarios y datos demo por defecto inicializados.")
    finally:
        db.close()

    yield

app = FastAPI(
    title="WMS 3PL API",
    description="Sistema de Gestión de Almacenes (WMS)",
    version="1.0.0",
    lifespan=lifespan
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(maestros.router)
app.include_router(ingresos.router)
app.include_router(almacenamiento.router)
app.include_router(egresos.router)
app.include_router(usuarios.router)
app.include_router(inventario.router)
app.include_router(kardex.router)


@app.get("/")
def read_root():
    return {"status": "ok", "message": "API WMS 3PL Funcionando correctamente"}