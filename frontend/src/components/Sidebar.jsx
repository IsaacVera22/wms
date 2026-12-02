import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Package,
  LayoutDashboard,
  Database,
  ArrowDownLeft,
  Box,
  Boxes,
  ArrowUpRight,
  Users,
  ChevronDown,
  FileText,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react';

const menu = [
  { name: 'Tablero', path: '/', icon: LayoutDashboard },
  { name: 'Usuarios', path: '/usuarios', icon: Users, soloAdmin: true },
  {
    name: 'Maestros',
    base: '/maestros',
    icon: Database,
    children: [
      { name: 'Entidades', path: '/maestros/entidades' },
      { name: 'Productos', path: '/maestros/productos' },
      { name: 'Ubicaciones', path: '/maestros/ubicaciones' },
      { name: 'Vehiculos', path: '/maestros/vehiculos' },
    ],
  },
  { name: 'Ingresos', path: '/ingresos', icon: ArrowDownLeft },
  { name: 'Almacenamiento', path: '/almacenamiento', icon: Boxes },
  { name: 'Egresos', path: '/egresos', icon: ArrowUpRight },
  {
    name: 'Stock',
    base: '/stock',
    icon: Box,
    children: [
      { name: 'Stock resumido', path: '/stock/resumen' },
      { name: 'Stock detallado', path: '/stock/detalle' },
    ],
  },
  {
    name: 'Reportes',
    base: '/reportes',
    icon: FileText,
    children: [
      { name: 'Reporte de ingresos', path: '/reportes/ingresos' },
      { name: 'Reporte de egresos', path: '/reportes/egresos' },
      { name: 'Kardex', path: '/reportes/kardex' },
    ],
  },
  { name: 'UI Kit', path: '/ui-kit', icon: Layers },
];

const claseItem = (isActive, extra = '') =>
  `sidebar-item ${isActive ? 'sidebar-item-active' : ''} ${extra}`;

function Grupo({ item, collapsed }) {
  const { pathname } = useLocation();
  const Icon = item.icon;
  const [abierto, setAbierto] = useState(pathname.startsWith(item.base));

  if (collapsed) {
    return (
      <NavLink
        to={item.children[0].path}
        className={({ isActive }) => claseItem(isActive, 'justify-center')}
        title={item.name}
      >
        <Icon className="w-[17px] h-[17px] shrink-0" />
      </NavLink>
    );
  }

  const grupoActivo = pathname.startsWith(item.base);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className={`sidebar-item w-full ${grupoActivo ? 'sidebar-item-open' : ''}`}
      >
        <Icon className="w-[17px] h-[17px] shrink-0" />
        <span className="flex-1 text-left">{item.name}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>

      {abierto && (
        <div className="space-y-0.5 mt-0.5">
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
    </>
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
        collapsed ? 'w-14' : 'w-[180px]'
      }`}
    >
      {/* Cabecera: logo + colapso */}
      <div className="h-12 flex items-center justify-between px-3 border-b border-sidebar-border bg-sidebar-header">
        <div className={`flex items-center gap-2 overflow-hidden ${collapsed ? 'w-full justify-center' : ''}`}>
          <Package className="w-[18px] h-[18px] text-logo-ray shrink-0" />
          {!collapsed && <span className="logo-text text-logo-text">miniWMS</span>}
        </div>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="p-1 text-sidebar-text hover:text-sidebar-active-text rounded-control transition-colors shrink-0"
            title="Colapsar barra lateral"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="p-1.5 border-b border-sidebar-border flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="p-1.5 text-sidebar-text hover:text-sidebar-active-text rounded-control transition-colors"
            title="Expandir barra lateral"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navegación */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {menuVisible.map((item) => {
          if (item.children) {
            return <Grupo key={item.base} item={item} collapsed={collapsed} />;
          }
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => claseItem(isActive, collapsed ? 'justify-center' : '')}
              title={collapsed ? item.name : undefined}
            >
              <Icon className="w-[17px] h-[17px] shrink-0" />
              {!collapsed && <span>{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Salir */}
      <div className="p-2 border-t border-sidebar-border">
        <button
          type="button"
          onClick={handleLogout}
          className={claseItem(false, `w-full ${collapsed ? 'justify-center' : ''}`)}
          title={collapsed ? 'Salir' : undefined}
        >
          <LogOut className="w-[17px] h-[17px] shrink-0" />
          {!collapsed && <span>Salir</span>}
        </button>
      </div>
    </aside>
  );
}
