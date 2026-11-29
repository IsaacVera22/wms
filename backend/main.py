from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.database import engine, SessionLocal, init_demo_users, init_demo_data, Base
from app.routers import auth, maestros, ingresos, almacenamiento, egresos, usuarios, inventario, kardex
from app.models.models import Ubicacion

def inicializar_ubicacion_cuarentena(db):
    try:
        cuarentena = db.query(Ubicacion).filter(Ubicacion.es_cuarentena == True).first()
        if not cuarentena:
            nueva_cuarentena = Ubicacion(
                rack="CUARENTENA",
                modulo=1,
                nivel=1,
                capacidad_peso_kg=999999.00,
                capacidad_volumen_m3=999999.00,
                es_cuarentena=True
            )
            db.add(nueva_cuarentena)
            db.commit()
            print("Ubicacion virtual 'CUARENTENA' creada exitosamente.")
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