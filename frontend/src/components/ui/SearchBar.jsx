import { X, SlidersHorizontal } from 'lucide-react';

const inputBase =
    'w-full py-2 text-base text-app-text border rounded-control outline-none transition-colors focus:ring-2 disabled:bg-surface-alt disabled:text-muted';
const estadoClase = (invalid) =>
    invalid
        ? 'bg-danger-light border-danger focus:ring-danger/20'
        : 'bg-surface border-border focus:border-primary focus:ring-primary/20';

export default function SearchBar({
    value = '',
    onChange,
    onEnter,
    onLupa,
    onClear,
    placeholder,
    tooltip = 'Buscar',
    disabled = false,
    invalid = false,
    className = '',
    showLupa = true,
    filterButton = null,
}) {
    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (onEnter) onEnter(e);
        }
    };

    const handleLupa = (e) => {
        e.preventDefault();
        if (onLupa) onLupa(e);
        else if (onEnter) onEnter(e);
    };

    const handleClear = (e) => {
        e.preventDefault();
        if (onClear) onClear(e);
    };

    return (
        <div className={`flex gap-2 ${className}`}>
            <div className="relative flex-1">
                <input
                    type="text"
                    value={value}
                    onChange={onChange}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    disabled={disabled}
                    className={`${inputBase} ${estadoClase(invalid)} px-3 pr-9`}
                />
                {value && !disabled && (
                    <button
                        type="button"
                        onClick={handleClear}
                        aria-label="Limpiar búsqueda"
                        title="Limpiar"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-primary transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {filterButton && (
                <button
                    type="button"
                    onClick={filterButton.onClick}
                    disabled={filterButton.disabled}
                    title={filterButton.tooltip || 'Filtros'}
                    aria-label={filterButton.tooltip || 'Filtros'}
                    className="px-3 py-2 bg-white border border-border rounded-control hover:bg-surface-alt transition-colors text-muted hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <SlidersHorizontal className="w-4 h-4" />
                </button>
            )}
        </div>
    );
}
