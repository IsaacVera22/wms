import { useAuth } from '../context/AuthContext';
import { User } from 'lucide-react';

export default function Header() {
  const { user } = useAuth();

  return (
    <header className="h-12 bg-surface text-app-text px-6 flex items-center justify-between shrink-0 border-b border-border">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="text-app-text font-medium">miniWMS</span>
        <span className="text-border">/</span>
        <span>Operación de almacén</span>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 bg-primary-light text-primary-text rounded-control flex items-center justify-center border border-border">
          <User className="w-4 h-4" />
        </div>
        <span className="text-sm text-app-text">
          {user?.nombre || 'Usuario'} {user?.apellido || ''}
        </span>
      </div>
    </header>
  );
}
