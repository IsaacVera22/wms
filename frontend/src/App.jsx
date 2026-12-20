import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import Login from './pages/Login';
import MainLayout from './components/MainLayout';
import Tablero from './pages/Tablero';
import Maestros from './pages/Maestros';
import ProductosCargaMasiva from './pages/ProductosCargaMasiva';
import Ingresos from './pages/Ingresos';
import Almacenamiento from './pages/Almacenamiento';
import AlmacenamientoCargaMasiva from './pages/AlmacenamientoCargaMasiva';
import Egresos from './pages/Egresos';
import Usuarios from './pages/Usuarios';
import ReporteIngresos from './pages/ReporteIngresos';
import StockResumen from './pages/StockResumen';
import StockDetalle from './pages/StockDetalle';
import ReporteEgresos from './pages/ReporteEgresos';
import Kardex from './pages/Kardex';

const ProtectedRoute = ({ children, soloAdmin = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className='min-h-screen bg-app-bg text-muted flex items-center justify-center'>
        Cargando sesion...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (soloAdmin && user.rol !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route path='/' element={<Tablero />} />
            <Route path='/maestros/entidades' element={<Maestros seccion='entidades' />} />
            <Route path='/maestros/productos' element={<Maestros seccion='productos' />} />
            <Route path='/maestros/productos/carga-masiva' element={<ProductosCargaMasiva />} />
            <Route path='/maestros/ubicaciones' element={<Maestros seccion='ubicaciones' />} />
            <Route path='/maestros/vehiculos' element={<Maestros seccion='vehiculos' />} />
            <Route path='/ingresos' element={<Ingresos />} />
            <Route path='/almacenamiento' element={<Almacenamiento />} />
            <Route path='/almacenamiento/carga-masiva' element={<AlmacenamientoCargaMasiva />} />
            <Route path='/egresos' element={<Egresos />} />
            <Route
              path='/usuarios'
              element={
                <ProtectedRoute soloAdmin>
                  <Usuarios />
                </ProtectedRoute>
              }
            />
            <Route path='/reportes/ingresos' element={<ReporteIngresos />} />
            <Route path='/reportes/egresos' element={<ReporteEgresos />} />
            <Route path='/reportes/kardex' element={<Kardex/>} />
            <Route path='/stock/resumen' element={<StockResumen />} />
            <Route path='/stock/detalle' element={<StockDetalle />} />
          </Route>
          
          <Route path='*' element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}