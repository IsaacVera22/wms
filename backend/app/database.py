from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from app.core.config import settings


engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True, # Mantiene la conexión activa con Supabase
    pool_size=10,
    max_overflow=20
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_demo_users(db: Session):
    from app.models.models import Usuario
    from app.core.security import hash_password

    demo_users = [
        {    
            "nombre": "Administrador",
            "apellido": "1",
            "username": "admin",
            "password": "admin",
            "activo": True
        }
    ]

    for user_data in demo_users:
        user = db.query(Usuario).filter(Usuario.username == user_data["username"]).first()
        if not user:
            new_user = Usuario(
                nombre=user_data["nombre"],
                apellido=user_data["apellido"],
                username=user_data["username"],
                password_hash=hash_password(user_data["password"]),
                activo=user_data["activo"]
            )
            db.add(new_user)

    db.commit()

def init_demo_data(db: Session):
    from app.models.models import RolEntidad
    roles_defecto = ["proveedor", "transporte", "chofer", "consignatario"]
    for r in roles_defecto:
        if not db.query(RolEntidad).filter(RolEntidad.nombre == r).first():
            db.add(RolEntidad(nombre=r))
    db.commit()