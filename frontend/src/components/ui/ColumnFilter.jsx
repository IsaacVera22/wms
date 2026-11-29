import { Filter } from 'lucide-react';

export function ColumnFilter({ label, value, onChange, options, defaultValue = 'todos' }) {
    const activo = value !== defaultValue;

    return (
        <span className="inline-flex items-center gap-1.5">
            {label}
            <span className="relative inline-flex">
                <select
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    title={`Filtrar por ${label.toLowerCase()}`}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                    {options.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                </select>
                <Filter className={`w-3.5 h-3.5 ${activo ? 'text-primary-text fill-primary-text' : 'text-muted'}`} />
            </span>
        </span>
    );
}
