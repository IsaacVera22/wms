import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { inputBase, estadoClase } from './Field';

const MAX_VISIBLES = 50;

export function Combobox({
    name, value, onChange, options,
    placeholder = 'Buscar...', invalid = false, required = false, disabled = false, className = '',
}) {
    const selected = options.find((o) => String(o.value) === String(value));
    const [texto, setTexto] = useState('');
    const [abierto, setAbierto] = useState(false);
    const [activo, setActivo] = useState(0);
    const contenedor = useRef(null);
    const inputRef = useRef(null);

    const coincidencias = useMemo(() => {
        const q = texto.trim().toLowerCase();
        return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    }, [options, texto]);
    const visibles = coincidencias.slice(0, MAX_VISIBLES);

    // Validación nativa: si es obligatorio, hay que elegir una opción de la lista
    useEffect(() => {
        inputRef.current?.setCustomValidity(
            required && !selected ? 'Selecciona una opción de la lista' : ''
        );
    }, [required, selected]);

    // Cerrar al hacer clic fuera
    useEffect(() => {
        const cerrar = (e) => {
            if (contenedor.current && !contenedor.current.contains(e.target)) setAbierto(false);
        };
        document.addEventListener('mousedown', cerrar);
        return () => document.removeEventListener('mousedown', cerrar);
    }, []);

    const elegir = (o) => {
        onChange({ target: { name, value: String(o.value) } });
        setAbierto(false);
        setTexto('');
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAbierto(true);
            setActivo((i) => Math.min(i + 1, visibles.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActivo((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && abierto) {
            e.preventDefault();
            if (visibles[activo]) elegir(visibles[activo]);
        } else if (e.key === 'Escape') {
            setAbierto(false);
        }
    };

    return (
        <div ref={contenedor} className={`relative ${className}`}>
            <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={abierto}
                aria-autocomplete="list"
                autoComplete="off"
                disabled={disabled}
                placeholder={selected && !abierto ? '' : placeholder}
                value={abierto ? texto : (selected?.label ?? '')}
                onFocus={() => { setAbierto(true); setTexto(''); setActivo(0); }}
                onChange={(e) => { setTexto(e.target.value); setActivo(0); setAbierto(true); }}
                onKeyDown={onKeyDown}
                className={`${inputBase} ${estadoClase(invalid)} px-3 pr-9 truncate`}
            />
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />

            {abierto && (
                <ul
                    role="listbox"
                    className="absolute z-20 mt-1 w-full max-h-60 overflow-auto bg-surface border border-border-control rounded-control shadow-lg py-1 text-sm"
                >
                    {visibles.length === 0 && (
                        <li className="px-3 py-2 text-muted">Sin coincidencias</li>
                    )}
                    {visibles.map((o, i) => (
                        <li
                            key={o.value}
                            role="option"
                            aria-selected={String(o.value) === String(value)}
                            onMouseDown={(e) => { e.preventDefault(); elegir(o); }}
                            onMouseEnter={() => setActivo(i)}
                            className={`px-3 py-1.5 cursor-pointer ${i === activo ? 'bg-primary-light text-primary-text' : ''}`}
                        >
                            {o.label}
                        </li>
                    ))}
                    {coincidencias.length > MAX_VISIBLES && (
                        <li className="px-3 py-1.5 text-xs text-muted border-t border-border">
                            Mostrando {MAX_VISIBLES} de {coincidencias.length}. Sigue escribiendo para acotar.
                        </li>
                    )}
                </ul>
            )}
        </div>
    );
}