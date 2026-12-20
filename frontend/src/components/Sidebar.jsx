import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Package, ChevronsDown, ChevronsUp } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { clearToken } from '../utils/authSession';

const menu = [
  { name: 'Tablero', path: '/' },
  { name: 'Usuarios', path: '/usuarios', soloAdmin: true },
  {
    name: 'Maestros',
    base: '/maestros',
    children: [
      { name: 'Entidades', path: '/maestros/entidades' },
      { name: 'Productos', path: '/maestros/productos' },
      { name: 'Ubicaciones', path: '/maestros/ubicaciones' },
      { name: 'Vehículos', path: '/maestros/vehiculos' },
    ],
  },
  { name: 'Ingresos', path: '/ingresos' },
  { name: 'Almacenamiento', path: '/almacenamiento' },
  { name: 'Egresos', path: '/egresos' },
  {
    name: 'Stock',
    base: '/stock',
    children: [
      { name: 'Stock resumido', path: '/stock/resumen' },
      { name: 'Stock detallado', path: '/stock/detalle' },
    ],
  },
  {
    name: 'Reportes',
    base: '/reportes',
    children: [
      { name: 'Reporte de ingresos', path: '/reportes/ingresos' },
      { name: 'Reporte de egresos', path: '/reportes/egresos' },
      { name: 'Kardex', path: '/reportes/kardex' },
    ],
  },
];

const claseItem = (isActive, extra = '') =>
  `sidebar-item ${isActive ? 'sidebar-item-active' : ''} ${extra}`.trim();

function Grupo({ item, abierto, onToggle }) {
  const { pathname } = useLocation();
  const grupoActivo = pathname.startsWith(item.base);

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={onToggle}
        className={`sidebar-item w-full ${grupoActivo ? 'sidebar-item-open' : ''}`}
        aria-expanded={abierto}
      >
        <span className="flex-1 text-left">{item.name}</span>
        <span className={`sidebar-caret ${abierto ? 'sidebar-caret-open' : ''}`} aria-hidden="true">›</span>
      </button>

      {abierto && (
        <div className="sidebar-submenu">
          {item.children.map((sub) => (
            <NavLink
              key={sub.path}
              to={sub.path}
              className={({ isActive }) => claseItem(isActive, 'sidebar-subitem')}
            >
              <span>{sub.name}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth() || {};
  const { pathname } = useLocation();
  const menuVisible = menu.filter((item) => !item.soloAdmin || user?.rol === 'admin');
  const grupos = menuVisible.filter((item) => item.children);
  const [abiertos, setAbiertos] = useState(() =>
    Object.fromEntries(
      grupos.map((item) => [item.base, pathname.startsWith(item.base)])
    )
  );
  const todosAbiertos = grupos.every((item) => abiertos[item.base]);
  const toggleTodos = () => {
    setAbiertos(
      Object.fromEntries(grupos.map((item) => [item.base, !todosAbiertos]))
    );
  };
  const toggleGrupo = (base) => {
    setAbiertos((prev) => ({ ...prev, [base]: !prev[base] }));
  };
  const navigate = useNavigate();

  const handleLogout = () => {
    if (logout) {
      logout();
    } else {
      clearToken();
      navigate('/login');
    }
  };

  if (collapsed) {
    return (
      <div className="shrink-0">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="m-2 flex h-9 w-9 items-center justify-center rounded-control border border-sidebar-border bg-sidebar-bg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-active-text transition-colors"
          title="Expandir menú"
          aria-label="Expandir menú"
        >
          »
        </button>
      </div>
    );
  }

  return (
    <aside className="bg-sidebar-bg text-sidebar-text flex flex-col shrink-0 border-r border-sidebar-border transition-all duration-300 w-56">
      <div className="flex flex-col gap-1 px-3 py-3 border-b border-sidebar-border bg-sidebar-header">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <div className="w-10 h-10 rounded-box border-border flex items-center justify-center">
              <Package className="w-6 h-6 text-white" />
            </div>
            <span className="logo-text sidebar-brand text-logo-text leading-none">WMS</span>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="px-2 py-1 text-xs text-sidebar-text hover:text-sidebar-active-text hover:bg-sidebar-hover rounded-control transition-colors shrink-0"
            title="Colapsar menú"
            aria-label="Colapsar menú"
          >
            «
          </button>
        </div>
        <div className="text-[11px] text-sidebar-text/70 tracking-wide">Gestión de depósito</div>
      </div>

      <nav className="sidebar-nav-scroll flex-1 p-2 space-y-1 overflow-y-auto">
        {menuVisible.map((item) => {
          if (item.children) {
            return (
              <Grupo
                key={item.base}
                item={item}
                abierto={abiertos[item.base]}
                onToggle={() => toggleGrupo(item.base)}
              />
            );
          }
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => claseItem(isActive)}
            >
              <span className="truncate">{item.name}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={toggleTodos}
          className="w-full flex items-center gap-1.5 px-2 py-1 mt-1 text-[11px] text-sidebar-text/60 hover:text-sidebar-active-text hover:bg-sidebar-hover rounded-control transition-colors"
        >
          {todosAbiertos ? <ChevronsUp size={14} /> : <ChevronsDown size={14} />}
          <span>{todosAbiertos ? 'Colapsar todo' : 'Desplegar todo'}</span>
        </button>
      </nav>

      <div className="p-2 border-t border-sidebar-border">
        <button
          type="button"
          onClick={handleLogout}
          className="sidebar-item w-full"
        >
          <span>Salir</span>
        </button>
      </div>
    </aside>
  );
}
