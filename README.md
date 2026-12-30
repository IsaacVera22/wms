<div align="center">

# 📦 WMS

**Sistema de gestión de almacén: productos, ubicaciones, ingresos, salidas y stock en un solo lugar.**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

[![Ver demo](https://img.shields.io/badge/🚀_VER_DEMO-FF4B00?style=for-the-badge)](https://wms-isaacvera.vercel.app)
![Backend Tests](https://github.com/IsaacVera22/wms/actions/workflows/tests.yml/badge.svg)

</div>

---

Proyecto realizado como parte de mi portafolio personal.

## 🚀 Demo en línea

**Aplicación:** https://wms-isaacvera.vercel.app

| Componente    | Servicio | Enlace |
|---------------|----------|--------|
| Frontend      | Vercel   | https://wms-isaacvera.vercel.app |
| Backend (API) | Render   | https://wms-vc3x.onrender.com/docs |
| Base de datos | Supabase | Privada |

> El backend usa el plan gratuito de Render, por lo que la primera carga puede tardar alrededor de un minuto.

## ✨ ¿Qué se puede hacer?

- 🔐 Iniciar sesión con usuarios del sistema
- 🏷️ Administrar productos, clientes/proveedores, ubicaciones y vehículos
- 📥 Registrar ingresos de mercadería
- 🗺️ Asignar productos a ubicaciones dentro del almacén
- 🚚 Registrar egresos y despachos
- 📊 Consultar stock resumido y detallado
- 🧾 Ver reportes de ingresos, egresos y kardex
- 👥 Gestionar usuarios (perfil administrador)

## 🛠️ Tecnologías usadas

- **Frontend:** React + Vite
- **Backend:** FastAPI (Python)
- **Base de datos:** PostgreSQL (compatible con Supabase)
- **Estilos:** Tailwind CSS

## 📁 Estructura del proyecto

```text
.
├── backend/    # API y lógica del sistema
└── frontend/   # Interfaz web
```

## 💻 Cómo ejecutarlo en local

### Requisitos

- Python 3.10+
- Node.js 18+
- Una base de datos PostgreSQL

### 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
cd wms
```

### 2. Configurar el backend

```bash
cd backend
python -m venv venv
# En Windows:
venv\Scripts\activate
# En Linux/Mac:
# source venv/bin/activate

pip install -r requirements.txt
```

Crea un archivo `.env` dentro de `backend/` con estas variables:

```env
DATABASE_URL=postgresql+psycopg://usuario:password@host:5432/nombre_db
SECRET_KEY=tu_clave_secreta
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
```

Inicia el servidor:

```bash
uvicorn main:app --reload
```

La API quedará disponible en `http://localhost:8000`.

### 3. Configurar el frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

La aplicación quedará disponible en `http://localhost:5173`.

## 🧪 Pruebas

El backend cuenta con una suite de pruebas automatizadas con `pytest` que cubre los módulos principales: autenticación, maestros, ingresos, almacenamiento, egresos, inventario, kardex y capacidad.

Las pruebas usan una base de datos PostgreSQL de test cuyo nombre debe terminar en `_test` (el tester se niega a ejecutarse contra cualquier otra base, como la de producción de `backend/.env`).

### Requisitos previos

- Python 3.12+ y el entorno virtual `backend/venv` creado (ver [Cómo ejecutarlo en local](#-cómo-ejecutarlo-en-local)).
- PostgreSQL local corriendo en `localhost:5432` **o** Docker Desktop.

### 1. Crear la base de datos de test

Opción A — PostgreSQL instalado localmente (pgAdmin o `psql`):

```sql
CREATE DATABASE wms_test;
```

Opción B — con Docker Desktop (solo la primera vez):

```powershell
docker run --name wms-test-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=wms_test -p 5432:5432 -d postgres:16
```

Si ya creaste el contenedor y reiniciaste la PC, inícialo con:

```powershell
docker start wms-test-db
```

### 2. Instalar dependencias de test

Abre una terminal en la raíz del proyecto, entra a `backend/` y activa el entorno virtual.

**PowerShell**

```powershell
cd backend
.\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

> Si PowerShell bloquea la activación por política de ejecución, ejecuta una vez en esa terminal:
> `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`

**CMD**

```cmd
cd backend
venv\Scripts\activate
pip install -r requirements-dev.txt
```

### 3. Ejecutar las pruebas

Por defecto el tester usa `postgresql+psycopg://postgres:postgres@localhost:5432/wms_test`. Si tu usuario y contraseña de PostgreSQL son `postgres` / `postgres`, solo ejecuta:

```powershell
pytest
```

Si tu usuario o contraseña son distintos, define `TEST_DATABASE_URL` antes de ejecutar. La variable solo dura esa sesión de terminal.

**PowerShell**

```powershell
$env:TEST_DATABASE_URL="postgresql+psycopg://TU_USUARIO:TU_PASSWORD@localhost:5432/wms_test"
pytest
```

**CMD**

```cmd
set TEST_DATABASE_URL=postgresql+psycopg://TU_USUARIO:TU_PASSWORD@localhost:5432/wms_test
pytest
```

Resultado esperado: todos los tests en verde (por ejemplo `46 passed`). Para ver cada test en detalle:

```powershell
pytest -v
pytest tests/test_auth.py
```

### Integración continua

El workflow [`.github/workflows/tests.yml`](.github/workflows/tests.yml) levanta automáticamente un PostgreSQL de test y ejecuta toda la suite en cada push a `main` y en cada pull request, sin configuración adicional.

## 🚧 Estado del proyecto

Proyecto en desarrollo, pensado para seguir mejorando y agregar nuevas funcionalidades.
