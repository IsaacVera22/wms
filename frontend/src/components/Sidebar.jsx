import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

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
  { name: 'UI Kit', path: '/ui-kit' },
];

const inicial = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

const claseItem = (isActive, extra = '') =>
  `sidebar-item ${isActive ? 'sidebar-item-active' : ''} ${extra}`;

function Grupo({ item, collapsed }) {
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(pathname.startsWith(item.base));

  if (collapsed) {
    return (
      <NavLink
        to={item.children[0].path}
        className={({ isActive }) => claseItem(isActive, 'justify-center px-0')}
        title={item.name}
      >
        <span className="text-[11px] font-semibold tracking-wide">{inicial(item.name)}</span>
      </NavLink>
    );
  }

  const grupoActivo = pathname.startsWith(item.base);

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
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
  const menuVisible = menu.filter((item) => !item.soloAdmin || user?.rol === 'admin');
  const navigate = useNavigate();

  const handleLogout = () => {
    if (logout) {
      logout();
    } else {
      localStorage.clear();
      navigate('/login');
    }
  };

  return (
    <aside
      className={`bg-sidebar-bg text-sidebar-text flex flex-col shrink-0 border-r border-sidebar-border transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <div className="h-14 flex items-center justify-between px-3 border-b border-sidebar-border bg-sidebar-header">
        <div className={`flex items-center min-w-0 ${collapsed ? 'w-full justify-center' : ''}`}>
          {collapsed ? (
            <span className="text-sm font-semibold text-logo-text tracking-wide">mW</span>
          ) : (
            <div className="min-w-0">
              <div className="logo-text text-logo-text leading-none">miniWMS</div>
              <div className="mt-1 text-[11px] text-sidebar-text/70 tracking-wide">Gestión de depósito</div>
            </div>
          )}
        </div>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="ml-2 px-2 py-1 text-xs text-sidebar-text hover:text-sidebar-active-text hover:bg-sidebar-hover rounded-control transition-colors shrink-0"
            title="Colapsar menú"
            aria-label="Colapsar menú"
          >
            «
          </button>
        )}
      </div>

      {collapsed && (
        <div className="px-2 py-2 border-b border-sidebar-border flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="px-2 py-1 text-xs text-sidebar-text hover:text-sidebar-active-text hover:bg-sidebar-hover rounded-control transition-colors"
            title="Expandir menú"
            aria-label="Expandir menú"
          >
            »
          </button>
        </div>
      )}

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {!collapsed && <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-sidebar-text/60">Navegación</p>}
        {menuVisible.map((item) => {
          if (item.children) {
            return <Grupo key={item.base} item={item} collapsed={collapsed} />;
          }
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => claseItem(isActive, collapsed ? 'justify-center px-0' : '')}
              title={collapsed ? item.name : undefined}
            >
              {collapsed ? (
                <span className="text-[11px] font-semibold tracking-wide">{inicial(item.name)}</span>
              ) : (
                <span className="truncate">{item.name}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-2 border-t border-sidebar-border">
        <button
          type="button"
          onClick={handleLogout}
          className={`sidebar-item w-full ${collapsed ? 'justify-center px-0' : ''}`}
          title={collapsed ? 'Salir' : undefined}
        >
          {collapsed ? <span className="text-[11px] font-semibold tracking-wide">SA</span> : <span>Salir</span>}
        </button>
      </div>
    </aside>
  );
}
