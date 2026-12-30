import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function ProtectedRoute({ children, soloAdmin = false }) {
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
}
