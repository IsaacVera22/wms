import { useState, useEffect, useRef } from 'react';
import { Filter } from 'lucide-react';

export function MultiFilter({ label, options, selected, onChange }) {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const cerrarSiClicFuera = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
        };
        document.addEventListener('mousedown', cerrarSiClicFuera);
        return () => document.removeEventListener('mousedown', cerrarSiClicFuera);
    }, []);

    const toggle = (value) =>
        onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);

    const activo = selected.length > 0;

    return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className={`inline-flex items-center gap-2 px-3 py-2 text-sm border rounded-control transition-colors ${
          activo
            ? 'border-primary text-primary-text bg-primary-light'
            : 'border-border text-app-text bg-surface hover:bg-surface-hover'
        }`}
      >
        <Filter className="w-4 h-4" />
        {label}
        {activo && <span className="text-xs">({selected.length})</span>}
      </button>

      {abierto && (
        <div className="absolute left-0 top-full mt-1 z-20 min-w-52 p-2 bg-surface border border-border rounded-card">
          <div className="flex items-center justify-between px-1 pb-2 mb-1 border-b border-border">
            <span className="text-xs text-muted">Filtrar por {label.toLowerCase()}</span>
            {activo && (
              <button type="button" onClick={() => onChange([])} className="text-xs text-primary-text hover:underline font-semibold">
                Limpiar
              </button>
            )}
          </div>
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 px-1 py-2 text-sm rounded-control cursor-pointer hover:bg-surface-hover">
              <input
                type="checkbox"
                checked={selected.includes(o.value)}
                onChange={() => toggle(o.value)}
                className="w-4 h-4 accent-primary"
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
