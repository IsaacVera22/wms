import { AlertCircle, Check, Clock, Info } from 'lucide-react';

const variants = {
    neutral: 'bg-surface-alt text-muted',
    info: 'bg-primary-light text-primary-text',
    success: 'bg-success-light text-success',
    warning: 'bg-warning-light text-warning',
    danger: 'bg-danger-light text-danger',
    purple: 'bg-purple-light text-purple',
    teal: 'bg-teal-light text-teal',
};

// Ícono por defecto según el estado. `icon={null}` lo desactiva.
const iconos = {
    success: Check,
    warning: Clock,
    danger: AlertCircle,
    info: Info,
};

export function Badge({ variant = 'neutral', icon, children }) {
    const Icon = icon === undefined ? iconos[variant] : icon;

    return (
        <span className={`inline-flex items-center gap-1 rounded-control px-2.5 py-0.5 text-xs font-medium ${variants[variant]}`}>
            {Icon && <Icon className="w-3 h-3 shrink-0" />}
            {children}
        </span>
    );
}
