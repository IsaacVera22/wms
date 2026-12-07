import { useAuth } from '../context/AuthContext';
import { User } from 'lucide-react';

export default function Header() {
  const { user } = useAuth();

  return (
    <div className="flex justify-end px-6 pt-4 pb-1 shrink-0">
      <div className="flex items-center gap-2.5 text-sm text-app-text">
        <div className="w-7 h-7 bg-primary-light text-primary-text rounded-control flex items-center justify-center border border-border">
          <User className="w-4 h-4" />
        </div>
        <span>
          {user?.nombre || 'Usuario'} {user?.apellido || ''}
        </span>
      </div>
    </div>
  );
}
