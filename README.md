# WMS Lite

Aplicación web para gestionar operaciones básicas de un almacén. Permite controlar productos, ubicaciones, ingresos, salidas y stock desde un solo lugar.

Proyecto realizado como parte de mi portafolio personal.

## 🚀 Demo en línea

**Aplicación:** https://wms-isaacvera.vercel.app

| Componente    | Servicio | Enlace |
|---------------|----------|--------|
| Frontend      | Vercel   | https://wms-isaacvera.vercel.app |
| Backend (API) | Render   | https://wms-vc3x.onrender.com/docs |
| Base de datos | Supabase | Privada |

> El backend usa el plan gratuito de Render, por lo que la primera carga puede tardar alrededor de un minuto.

## ¿Qué se puede hacer?

- Iniciar sesión con usuarios del sistema
- Administrar productos, clientes/proveedores, ubicaciones y vehículos
- Registrar ingresos de mercadería
- Asignar productos a ubicaciones dentro del almacén
- Registrar egresos y despachos
- Consultar stock resumido y detallado
- Ver reportes de ingresos, egresos y kardex
- Gestionar usuarios (perfil administrador)

## Tecnologías usadas

- **Frontend:** React + Vite
- **Backend:** FastAPI (Python)
- **Base de datos:** PostgreSQL (compatible con Supabase)
- **Estilos:** Tailwind CSS

## Estructura del proyecto

```text
.
├── backend/    # API y lógica del sistema
└── frontend/   # Interfaz web
```

## Cómo ejecutarlo en local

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

## Usuario inicial (solo en local)

Al iniciar por primera vez, el sistema crea un usuario administrador por defecto:

- **Usuario:** `admin`
- **Contraseña:** `admin`

> Cambia estas credenciales antes de publicar la aplicación.

## Estado del proyecto

Proyecto en desarrollo, pensado para seguir mejorando y agregar nuevas funcionalidades.
