import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';
import { inputBase, estadoClase } from './Field';

const MAX_VISIBLES = 50;
const ALTURA_MAX = 240;
const MARGEN = 4;
const Z_INDEX = 9999;

export function Combobox({
    name, value, onChange, options,
    placeholder = 'Buscar...', invalid = false, required = false, disabled = false, className = '',
    minChars = 0, emptyText = 'No hay datos disponibles', loading = false,
    loadingText = 'Cargando opciones...', clearable = false,
}) {
    const selected = options.find((o) => String(o.value) === String(value));
    const [texto, setTexto] = useState('');
    const [abierto, setAbierto] = useState(false);
    const [activo, setActivo] = useState(0);
    const [posicion, setPosicion] = useState(null);
    const contenedor = useRef(null);
    const inputRef = useRef(null);
    const panelRef = useRef(null);

    const consulta = texto.trim().toLowerCase();
    const suficiente = consulta.length >= minChars;
    const coincidencias = useMemo(() => {
        const q = texto.trim().toLowerCase();
        if (q.length < minChars) return [];
        return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    }, [options, texto, minChars]);
    const visibles = coincidencias.slice(0, MAX_VISIBLES);

    // Calcula la posición del panel flotante a partir del input.
    const calcularPosicion = useCallback(() => {
        const input = inputRef.current;
        if (!input) return;
        const rect = input.getBoundingClientRect();
        const altoViewport = window.innerHeight;
        const espacioAbajo = altoViewport - rect.bottom - MARGEN;
        const espacioArriba = rect.top - MARGEN;

        // Si no entra cómodo abajo y hay más espacio arriba, se abre hacia arriba.
        const abrirArriba = espacioAbajo < ALTURA_MAX && espacioArriba > espacioAbajo;
        const disponible = abrirArriba ? espacioArriba : espacioAbajo;
        const maxHeight = Math.max(0, Math.min(ALTURA_MAX, disponible));

        setPosicion({
            left: rect.left,
            width: rect.width,
            maxHeight,
            ...(abrirArriba
                ? { bottom: altoViewport - rect.top + MARGEN }
                : { top: rect.bottom + MARGEN }),
        });
    }, []);

    // Validación nativa: si es obligatorio, hay que elegir una opción de la lista
    useEffect(() => {
        inputRef.current?.setCustomValidity(
            required && !selected ? 'Selecciona una opción de la lista' : ''
        );
    }, [required, selected]);

    // Reposicionar al abrir y mientras haya scroll (de cualquier ancestro) o resize.
    useLayoutEffect(() => {
        if (!abierto) return;
        calcularPosicion();
        const reposicionar = () => calcularPosicion();
        window.addEventListener('scroll', reposicionar, true);
        window.addEventListener('resize', reposicionar);
        return () => {
            window.removeEventListener('scroll', reposicionar, true);
            window.removeEventListener('resize', reposicionar);
        };
    }, [abierto, calcularPosicion]);

    // Cerrar al hacer clic fuera (el panel vive en un portal, fuera del componente)
    useEffect(() => {
        const cerrar = (e) => {
            if (contenedor.current?.contains(e.target)) return;
            if (panelRef.current?.contains(e.target)) return;
            setAbierto(false);
        };
        document.addEventListener('mousedown', cerrar);
        return () => document.removeEventListener('mousedown', cerrar);
    }, []);

    // Cerrar con Escape aunque el foco no esté en el input
    useEffect(() => {
        if (!abierto) return;
        const onKey = (e) => {
            if (e.key === 'Escape') setAbierto(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [abierto]);

    const elegir = (o) => {
        onChange({ target: { name, value: String(o.value) } });
        setAbierto(false);
        setTexto('');
    };

    const limpiar = (e) => {
        e.preventDefault();
        e.stopPropagation();
        onChange({ target: { name, value: '' } });
        setTexto('');
        setAbierto(false);
    };

    const mostrarLimpiar = clearable && selected && !disabled;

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

    const panel = abierto && posicion && createPortal(
        <ul
            ref={panelRef}
            role="listbox"
            style={{
                position: 'fixed',
                left: posicion.left,
                width: posicion.width,
                maxHeight: posicion.maxHeight,
                zIndex: Z_INDEX,
                ...(posicion.top !== undefined ? { top: posicion.top } : { bottom: posicion.bottom }),
            }}
            className="overflow-auto bg-surface border border-border-control rounded-control shadow-lg py-1 text-sm"
        >
            {loading ? (
                <li className="px-3 py-2 text-muted">{loadingText}</li>
            ) : options.length === 0 ? (
                <li className="px-3 py-2 text-muted">{emptyText}</li>
            ) : !suficiente ? (
                <li className="px-3 py-2 text-muted">
                    {minChars > 1 ? `Escribe al menos ${minChars} caracteres para buscar` : 'Escribe para buscar'}
                </li>
            ) : (
                <>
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
                </>
            )}
        </ul>,
        document.body
    );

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
                placeholder={selected && !abierto ? '' : (loading ? loadingText : placeholder)}
                value={abierto ? texto : (selected?.label ?? '')}
                onFocus={() => { setAbierto(true); setTexto(''); setActivo(0); }}
                onChange={(e) => { setTexto(e.target.value); setActivo(0); setAbierto(true); }}
                onKeyDown={onKeyDown}
                className={`${inputBase} ${estadoClase(invalid)} px-3 pr-9 truncate`}
            />
            {mostrarLimpiar ? (
                <button
                    type="button"
                    aria-label="Limpiar selección"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={limpiar}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-muted hover:text-slate-700 hover:bg-slate-200/70"
                >
                    <X className="w-4 h-4" />
                </button>
            ) : (
                <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            )}

            {panel}
        </div>
    );
}
