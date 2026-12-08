from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session
from typing import Literal

from app.database import get_db
from app.models.models import Usuario
from app.schemas.schemas import UsuarioCreate, UsuarioUpdate, UsuarioOut, UsuarioPage
from app.core.security import hash_password, get_current_user, require_admin

router = APIRouter(
    prefix="/usuarios",
    tags=["Gestion de Usuarios"],
    dependencies=[Depends(require_admin)],
)

def _validar_no_autodesactivacion(usuario: Usuario, current_user: Usuario, activo: bool | None):
    if usuario.id == current_user.id and activo is False:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No puedes desactivar tu propio usuario."
        )

def _validar_no_quitarse_admin(usuario: Usuario, current_user: Usuario, rol: str | None):
    if usuario.id == current_user.id and rol is not None and rol != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No puedes quitarte el rol de administrador."
        )

@router.get("", response_model=UsuarioPage)
def listar_usuarios(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    q: str | None = Query(None, max_length=100),
    rol: Literal["admin", "usuario"] | None = None,
    activo: bool | None = None,
    db: Session = Depends(get_db),
):
    filtros = []

    if q and q.strip():
        termino = q.strip()
        nombre_completo = func.concat(Usuario.nombre, " ", Usuario.apellido)
        filtros.append(
            or_(
                nombre_completo.icontains(termino, autoescape=True),
                Usuario.username.icontains(termino, autoescape=True),
            )
        )
    if rol is not None:
        filtros.append(Usuario.rol == rol)
    if activo is not None:
        filtros.append(Usuario.activo == activo)

    total = db.scalar(select(func.count()).select_from(Usuario).where(*filtros)) or 0

    items = db.scalars(
        select(Usuario)
        .where(*filtros)
        .order_by(Usuario.apellido, Usuario.nombre, Usuario.id)  # orden estable entre páginas
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {"items": items, "total": total, "page": page, "page_size": page_size}

@router.post("", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def crear_usuario(
    usuario_data: UsuarioCreate,
    db: Session = Depends(get_db),
):
    username = usuario_data.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="El nombre de usuario es obligatorio.")

    existe = db.query(Usuario).filter(Usuario.username == username).first()
    if existe:
        raise HTTPException(status_code=400, detail="El nombre de usuario ya está en uso.")

    usuario = Usuario(
        nombre=usuario_data.nombre,
        apellido=usuario_data.apellido,
        username=username,
        password_hash=hash_password(usuario_data.password),
        rol=usuario_data.rol,
        activo=usuario_data.activo if usuario_data.activo is not None else True,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return usuario

@router.put("/{usuario_id}", response_model=UsuarioOut)
def actualizar_usuario(
    usuario_id: int,
    usuario_data: UsuarioUpdate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    data = usuario_data.model_dump(exclude_unset=True)

    _validar_no_autodesactivacion(usuario, current_user, data.get("activo"))
    _validar_no_quitarse_admin(usuario, current_user, data.get("rol"))

    if "password" in data and data["password"]:
        data["password_hash"] = hash_password(data.pop("password"))

    for key, value in data.items():
        setattr(usuario, key, value)

    db.commit()
    db.refresh(usuario)
    return usuario

@router.patch("/{usuario_id}/estado", response_model=UsuarioOut)
def cambiar_estado_usuario(
    usuario_id: int,
    activo: bool,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user)
):
    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    _validar_no_autodesactivacion(usuario, current_user, activo)

    usuario.activo = activo
    db.commit()
    db.refresh(usuario)
    return usuario