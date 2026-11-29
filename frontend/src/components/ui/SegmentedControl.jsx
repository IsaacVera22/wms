// options: [{ value, label }]. value: la opción activa. onChange recibe el nuevo value
export function SegmentedControl({ options, value, onChange, className = '' }) {
  return (
    <div className={`inline-flex gap-1 p-1 bg-surface-alt rounded-control ${className}`} role="group">
      {options.map((o) => {
        const activo = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={activo} // avisa a los lectores de pantalla cuál está activo
            // Todos llevan borde (transparente si están inactivos) para que no "salten" al cambiar
            className={`px-3 py-1.5 text-xs font-medium rounded-control border transition-colors ${
              activo ? 'bg-surface text-primary-text border-border' : 'border-transparent text-muted hover:text-app-text'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
