<div align="center">

# 📦 WMS

**Sistema de gestión de almacén: productos, ubicaciones, ingresos, salidas y stock en un solo lugar.**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

[![Ver demo](https://img.shields.io/badge/🚀_VER_DEMO-FF4B00?style=for-the-badge)](https://wms-isaacvera.vercel.app)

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

## 🚧 Estado del proyecto

Proyecto en desarrollo, pensado para seguir mejorando y agregar nuevas funcionalidades.
