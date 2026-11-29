import { AlertCircle, CheckCircle2 } from 'lucide-react';

// Cada variante define sus colores y su ícono
const estilos = {
  danger: { clases: 'text-danger bg-danger-light', Icon: AlertCircle },
  success: { clases: 'text-success bg-success-light', Icon: CheckCircle2 },
};

export function Alert({ variant = 'danger', children }) {
  if (!children) return null; // sin mensaje, no se dibuja
  const { clases, Icon } = estilos[variant]; // Icon con mayúscula para poder usarlo como componente
  return (
    // 'alert' interrumpe al lector de pantalla (errores); 'status' avisa sin interrumpir (éxitos)
    <div role={variant === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-2 p-3 text-sm rounded-control ${clases}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
