import os

# --- CONFIGURACIÓN ---
ESTRUCTURA_OUTPUT = "directorio.txt"

# True  -> solo carpetas
# False -> carpetas y archivos (solo nombres, sin exportar contenido)
SOLO_CARPETAS = False

# Descripción del proyecto que se escribe al inicio del archivo (déjala vacía si no la quieres).
# Ajusta estas líneas a tu stack real.
DESCRIPCION = [
    "Proyecto: WMS Lite (sistema de gestión de almacén)",
    "Backend: Python + FastAPI, SQLAlchemy 2, Pydantic 2, Uvicorn",
    "Auth: JWT (python-jose) + bcrypt (passlib)",
    "Base de datos: PostgreSQL en Supabase, conexión con psycopg 3",
    "Frontend: React 19 + Vite, React Router 7, Axios, Lucide",
    "Estilos: Tailwind CSS 4",
    "Calidad: ESLint",
]

IGNORE_DIRS = {
    ".git", "node_modules", "__pycache__", ".venv", "venv",
    "dist", "build", ".idea", ".vscode", ".supabase", ".next",
}

IGNORE_EXTENSIONS = {
    ".pyc", ".exe", ".zip", ".tar", ".gz", ".db", ".sqlite3",
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".pdf",
}

IGNORE_FILES = {
    ESTRUCTURA_OUTPUT, "directorio.py", "comandos.txt",
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    ".env", ".env_local",
}


def listar(path, prefijo, lineas, contador):
    """Recorre el directorio recursivamente y arma el árbol."""
    try:
        entradas = sorted(os.listdir(path), key=str.lower)
    except PermissionError:
        return

    carpetas = [e for e in entradas
                if os.path.isdir(os.path.join(path, e)) and e not in IGNORE_DIRS]
    archivos = []
    if not SOLO_CARPETAS:
        archivos = [e for e in entradas
                    if os.path.isfile(os.path.join(path, e))
                    and e not in IGNORE_FILES
                    and os.path.splitext(e)[1].lower() not in IGNORE_EXTENSIONS]

    items = [(c, True) for c in carpetas] + [(a, False) for a in archivos]

    for i, (nombre, es_dir) in enumerate(items):
        ultimo = i == len(items) - 1
        conector = "└── " if ultimo else "├── "
        lineas.append(f"{prefijo}{conector}{nombre}{'/' if es_dir else ''}")

        if es_dir:
            contador["carpetas"] += 1
            listar(os.path.join(path, nombre),
                   prefijo + ("    " if ultimo else "│   "), lineas, contador)
        else:
            contador["archivos"] += 1


def generar_estructura(root_dir="."):
    nombre_raiz = os.path.basename(os.path.abspath(root_dir))
    lineas = [f"ESTRUCTURA DEL PROYECTO: {nombre_raiz}", "=" * 80]
    if DESCRIPCION:
        lineas += DESCRIPCION + ["=" * 80]
    lineas += ["", f"{nombre_raiz}/"]
    contador = {"carpetas": 0, "archivos": 0}

    listar(root_dir, "", lineas, contador)

    with open(ESTRUCTURA_OUTPUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lineas) + "\n")

    print("¡Listo!")
    print(f"Carpetas: {contador['carpetas']} | Archivos listados: {contador['archivos']}")
    print(f"-> Guardado en: ./{ESTRUCTURA_OUTPUT}")


if __name__ == "__main__":
    generar_estructura()
