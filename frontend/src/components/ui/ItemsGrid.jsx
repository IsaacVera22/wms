import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from './Section';
import { Button } from './Button';
import { Alert } from './Alert';
import { Input } from './Field';
import { celdaEditableClase, celdaEditableResaltadaClase } from './gridStyles';
import { MAX_ITEMS_POR_DOCUMENTO, aNumero, cantidadValida, normalizarCodigo } from './itemsGridUtils';

const MIN_ROWS = 10;
const CANTIDAD_POR_DEFECTO = 10;

let filaSeq = 0;

const nuevaFila = (datos = {}) => ({
    key: `fila-${++filaSeq}`,
    codigo: datos.codigo ?? '',
    cantidad: datos.cantidad ?? '',
    producto: datos.producto ?? null,
    estado: datos.estado ?? 'vacio',
    error: datos.error ?? '',
});

const filasVacias = (n) => Array.from({ length: n }, () => nuevaFila());

const inputBase = celdaEditableClase;

const construirDetallePorDefecto = (fila, cantidad) => ({
    producto_id: fila.producto.id,
    codigo: fila.producto.codigo,
    descripcion: fila.producto.descripcion,
    cantidad,
    volumen_total_m3: Number((fila.producto.volumen_m3 * cantidad).toFixed(6)),
    peso_total_kg: Number((fila.producto.peso_kg * cantidad).toFixed(2)),
});

export default function ItemsGrid({
    enabled,
    disabledMessage,
    resetKey,
    title,
    aside,
    resolverCodigos,
    aplicarResultado,
    errorFila,
    generarAlertas,
    construirDetalle = construirDetallePorDefecto,
    filaParaTotales,
    initialRows = [],
    onDetallesChange,
    onValidChange,
    minRows = MIN_ROWS,
    maxRows = MAX_ITEMS_POR_DOCUMENTO,
    cantidadAgregarPorDefecto = CANTIDAD_POR_DEFECTO,
    requiereStock = false,
}) {
    const crearFilasIniciales = useCallback((rows) => {
        const resultado = (rows || []).map((row) => {
            const producto = row.producto ? { ...row.producto } : null;
            const codigo = String(row.codigo ?? producto?.codigo ?? '').trim();
            let estado = row.estado;
            if (!estado) {
                if (!codigo) estado = 'vacio';
                else if (!producto) estado = 'pending';
                else if (requiereStock && producto.stock_disponible == null) estado = 'pending';
                else estado = 'ok';
            }
            return nuevaFila({
                codigo,
                cantidad: row.cantidad ?? '',
                producto,
                estado,
                error: row.error ?? '',
            });
        });
        while (resultado.length < minRows) resultado.push(nuevaFila());
        return resultado.slice(0, maxRows);
    }, [minRows, maxRows, requiereStock]);

    const [filas, setFilas] = useState(() => crearFilasIniciales(initialRows));
    const [cantidadAgregar, setCantidadAgregar] = useState(String(cantidadAgregarPorDefecto));
    const [resolviendo, setResolviendo] = useState(false);
    const [aviso, setAviso] = useState('');

    const inputsRef = useRef(new Map());
    const enVueloRef = useRef(new Set());
    const filasRef = useRef(filas);
    const initialRowsRef = useRef(initialRows);
    const resetAnteriorRef = useRef(resetKey);

    const sinAcceso = !enabled;
    const excedeMaximo = (initialRows?.length || 0) > maxRows;

    const registrarRef = (key, campo) => (elemento) => {
        const entrada = inputsRef.current.get(key) || {};
        entrada[campo] = elemento;
        inputsRef.current.set(key, entrada);
    };

    const enfocar = (key, campo) => {
        requestAnimationFrame(() => {
            const elemento = inputsRef.current.get(key)?.[campo];
            if (elemento) {
                elemento.focus();
                elemento.select?.();
            }
        });
    };

    const resolverFilasIniciales = useCallback(async (filasBase) => {
        if (!enabled) return;
        const codigos = [];
        const vistos = new Set();
        for (const fila of filasBase) {
            const codigo = (fila.codigo || '').trim();
            if (!codigo) continue;
            if (fila.producto && (!requiereStock || fila.producto.stock_disponible != null)) continue;
            const clave = normalizarCodigo(codigo);
            if (vistos.has(clave)) continue;
            vistos.add(clave);
            codigos.push(codigo);
        }
        if (codigos.length === 0) return;

        setResolviendo(true);
        try {
            const mapa = await resolverCodigos(codigos);
            setFilas((previas) => previas.map((fila) => {
                const clave = normalizarCodigo(fila.codigo);
                if (!clave || !vistos.has(clave)) return fila;
                return aplicarResultado(fila, mapa.get(clave));
            }));
        } catch {
            setAviso('No se pudieron validar los códigos iniciales.');
        } finally {
            setResolviendo(false);
        }
    }, [aplicarResultado, enabled, requiereStock, resolverCodigos]);

    useEffect(() => {
        initialRowsRef.current = initialRows;
    }, [initialRows]);

    useEffect(() => {
        filasRef.current = filas;
    }, [filas]);

    // Resolver códigos precargados (por ejemplo al editar un egreso).
    useEffect(() => {
        resolverFilasIniciales(filasRef.current);
    }, [resolverFilasIniciales]);

    // Al cambiar de contexto (proveedor/consignatario) se reinicia la grilla.
    useEffect(() => {
        if (resetAnteriorRef.current === resetKey) return;
        resetAnteriorRef.current = resetKey;
        const filasBase = crearFilasIniciales(initialRowsRef.current);
        setFilas(filasBase);
        setAviso('');
        resolverFilasIniciales(filasBase);
    }, [resetKey, crearFilasIniciales, resolverFilasIniciales]);

    const fusionarDuplicados = (filasActuales) => {
        const porCodigo = new Map();
        const resultado = [];
        for (const fila of filasActuales) {
            const clave = normalizarCodigo(fila.codigo);
            if (!clave || !fila.producto || fila.estado !== 'ok') {
                resultado.push(fila);
                continue;
            }
            if (!porCodigo.has(clave)) {
                porCodigo.set(clave, resultado.length);
                resultado.push(fila);
                continue;
            }
            const indice = porCodigo.get(clave);
            const destino = resultado[indice];
            const total = aNumero(destino.cantidad) + aNumero(fila.cantidad);
            resultado[indice] = { ...destino, cantidad: total > 0 ? String(total) : destino.cantidad };
            resultado.push(nuevaFila());
        }
        return resultado;
    };

    const resolverFila = useCallback(async (fila) => {
        const codigo = (fila.codigo || '').trim();
        if (!codigo || !enabled) return false;

        const clave = normalizarCodigo(codigo);
        if (enVueloRef.current.has(clave)) return false;
        enVueloRef.current.add(clave);
        setResolviendo(true);
        try {
            const mapa = await resolverCodigos([codigo]);
            const item = mapa.get(clave);
            const aplicada = aplicarResultado({ ...fila, codigo }, item);
            setFilas((previas) => {
                const actualizada = previas.map((f) =>
                    f.key === fila.key ? aplicarResultado(f, item) : f
                );
                return fusionarDuplicados(actualizada);
            });
            return aplicada.estado === 'ok';
        } catch {
            setFilas((previas) => previas.map((f) =>
                f.key === fila.key
                    ? { ...f, producto: null, estado: 'invalido', error: 'Código no encontrado' }
                    : f
            ));
            return false;
        } finally {
            enVueloRef.current.delete(clave);
            setResolviendo(false);
        }
    }, [aplicarResultado, enabled, resolverCodigos]);

    const parsearPegado = (texto) => {
        const lineas = texto.replace(/\r/g, '').split('\n');
        if (lineas.length && lineas[lineas.length - 1] === '') lineas.pop();

        const items = [];
        for (const linea of lineas) {
            if (!linea.trim()) continue;
            const columnas = linea.split('\t');
            const codigo = (columnas[0] || '').trim();
            if (!codigo) continue;

            const cantidadTexto = (columnas[1] ?? '').trim();
            let cantidad = '1';
            if (cantidadTexto !== '') {
                const numero = Number(cantidadTexto.replace(',', '.'));
                cantidad = Number.isFinite(numero) ? String(numero) : '';
            }
            items.push({ codigo, cantidad });
        }

        const combinados = [];
        const indicePorCodigo = new Map();
        for (const item of items) {
            const clave = normalizarCodigo(item.codigo);
            if (indicePorCodigo.has(clave)) {
                const indice = indicePorCodigo.get(clave);
                const total = aNumero(combinados[indice].cantidad) + aNumero(item.cantidad);
                combinados[indice] = {
                    ...combinados[indice],
                    cantidad: total > 0 ? String(total) : combinados[indice].cantidad,
                };
            } else {
                indicePorCodigo.set(clave, combinados.length);
                combinados.push({ ...item });
            }
        }
        return combinados;
    };

    const aplicarPegado = async (filaInicio, texto) => {
        const items = parsearPegado(texto);
        if (items.length === 0) return;

        setAviso('');
        setResolviendo(true);
        let mapa;
        try {
            mapa = await resolverCodigos(items.map((item) => item.codigo));
        } catch {
            setAviso('No se pudieron resolver los códigos pegados.');
            return;
        } finally {
            setResolviendo(false);
        }

        setFilas((previas) => {
            const nuevas = previas.map((fila) => ({ ...fila }));
            const vaciasDisponibles = [];
            for (let i = filaInicio; i < nuevas.length; i += 1) {
                if (!nuevas[i].codigo.trim()) vaciasDisponibles.push(i);
            }
            let punteroVacia = 0;
            let seAlcanzoMaximo = false;

            for (const item of items) {
                const itemResuelto = mapa.get(normalizarCodigo(item.codigo));
                const clave = normalizarCodigo(item.codigo);

                const existente = nuevas.findIndex((fila) => normalizarCodigo(fila.codigo) === clave);
                if (existente >= 0) {
                    const destino = nuevas[existente];
                    const total = aNumero(destino.cantidad) + aNumero(item.cantidad);
                    nuevas[existente] = aplicarResultado(
                        { ...destino, cantidad: total > 0 ? String(total) : destino.cantidad },
                        itemResuelto
                    );
                    continue;
                }

                let indiceDestino;
                if (punteroVacia < vaciasDisponibles.length) {
                    indiceDestino = vaciasDisponibles[punteroVacia];
                    punteroVacia += 1;
                } else {
                    if (nuevas.length >= maxRows) {
                        seAlcanzoMaximo = true;
                        continue;
                    }
                    nuevas.push(nuevaFila());
                    indiceDestino = nuevas.length - 1;
                }

                nuevas[indiceDestino] = aplicarResultado(
                    { ...nuevas[indiceDestino], codigo: item.codigo, cantidad: item.cantidad },
                    itemResuelto
                );
            }

            while (nuevas.length < minRows) nuevas.push(nuevaFila());

            if (seAlcanzoMaximo) {
                setAviso(`Se alcanzó el máximo de ${maxRows} filas; algunas filas pegadas no se agregaron.`);
            }
            return nuevas.slice(0, maxRows);
        });
    };

    const manejarPegado = (evento, filaInicio) => {
        if (sinAcceso) return;
        const texto = evento.clipboardData?.getData('text') ?? '';
        if (!texto.includes('\n') && !texto.includes('\t')) return;
        evento.preventDefault();
        aplicarPegado(filaInicio, texto);
    };

    const manejarCodigoChange = (key, valor) => {
        setAviso('');
        setFilas((previas) => previas.map((fila) => {
            if (fila.key !== key) return fila;
            return {
                ...fila,
                codigo: valor,
                producto: null,
                estado: valor.trim() ? 'pending' : 'vacio',
                error: '',
            };
        }));
    };

    const manejarCantidadChange = (key, valor) => {
        setFilas((previas) => previas.map((fila) =>
            fila.key === key ? { ...fila, cantidad: valor } : fila
        ));
    };

    const manejarCodigoEnter = async (evento, fila) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();
        if (sinAcceso) return;

        const codigo = (evento.currentTarget.value || '').trim();
        if (!codigo) {
            const indice = filas.findIndex((f) => f.key === fila.key);
            if (indice >= 0 && indice < filas.length - 1) enfocar(filas[indice + 1].key, 'codigo');
            return;
        }

        const valido = await resolverFila({ key: fila.key, codigo });
        if (valido) enfocar(fila.key, 'cantidad');
    };

    const manejarCantidadEnter = (evento, fila, indice) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();

        if (indice < filas.length - 1) {
            enfocar(filas[indice + 1].key, 'codigo');
            return;
        }

        if (filas.length >= maxRows) return;
        const nueva = nuevaFila();
        setFilas((previas) => [...previas, nueva]);
        enfocar(nueva.key, 'codigo');
    };

    const manejarCodigoBlur = (evento, fila) => {
        if (sinAcceso) return;
        const codigo = (evento.currentTarget.value || '').trim();
        if (!codigo) return;
        if (fila.estado === 'ok' || fila.estado === 'invalido') return;
        resolverFila({ key: fila.key, codigo });
    };

    const agregarFilas = () => {
        const solicitadas = Math.min(
            Math.max(parseInt(cantidadAgregar, 10) || 1, 1),
            maxRows
        );
        if (filas.length >= maxRows) {
            setAviso(`Ya se alcanzó el máximo de ${maxRows} filas.`);
            return;
        }
        const disponibles = maxRows - filas.length;
        const agregar = Math.min(solicitadas, disponibles);
        setFilas((previas) => [...previas, ...filasVacias(agregar)]);
        setAviso(agregar < solicitadas ? `Solo se agregaron ${agregar} filas por el límite de ${maxRows}.` : '');
    };

    const eliminarFila = (key) => {
        setFilas((previas) => {
            const restantes = previas.filter((fila) => fila.key !== key);
            while (restantes.length < minRows) restantes.push(nuevaFila());
            return restantes;
        });
    };

    const resumen = useMemo(() => {
        const validos = [];
        const invalidos = [];
        const cantidadErronea = [];
        const pendientes = [];
        const conError = [];

        for (const fila of filas) {
            const codigo = fila.codigo.trim();
            if (!codigo) continue;

            if (fila.estado === 'ok') {
                if (!cantidadValida(fila.cantidad)) cantidadErronea.push(fila);
                else if (errorFila(fila, filas)) conError.push(fila);
                else validos.push(fila);
            } else if (fila.estado === 'invalido') {
                invalidos.push(fila);
            } else {
                pendientes.push(fila);
            }
        }

        return { validos, invalidos, cantidadErronea, pendientes, conError };
    }, [filas, errorFila]);

    useEffect(() => {
        const detalles = resumen.validos.map((fila) => {
            const cantidad = Number(fila.cantidad);
            return construirDetalle(fila, cantidad);
        });

        const filasConCodigo =
            resumen.validos.length +
            resumen.invalidos.length +
            resumen.cantidadErronea.length +
            resumen.pendientes.length +
            resumen.conError.length;

        onDetallesChange?.(detalles);
        onValidChange?.(
            Boolean(enabled) &&
            !excedeMaximo &&
            detalles.length > 0 &&
            filasConCodigo === resumen.validos.length
        );
    }, [resumen, enabled, excedeMaximo, construirDetalle, onDetallesChange, onValidChange]);

    const mensajesAlerta = generarAlertas?.({ filas, resumen }) ?? [];

    const filasTotales = filaParaTotales
        ? filas.filter((fila) => fila.codigo.trim() && filaParaTotales(fila, filas))
        : resumen.validos;

    const totalCantidad = filasTotales.reduce((acc, fila) => acc + aNumero(fila.cantidad), 0);
    const totalVolumen = filasTotales.reduce(
        (acc, fila) => acc + (fila.producto ? fila.producto.volumen_m3 * aNumero(fila.cantidad) : 0),
        0
    );
    const totalPeso = filasTotales.reduce(
        (acc, fila) => acc + (fila.producto ? fila.producto.peso_kg * aNumero(fila.cantidad) : 0),
        0
    );

    return (
        <Section
            title={title}
            aside={
                <div className="flex items-center gap-2">
                    {resolviendo && <span className="text-sm text-muted">Resolviendo…</span>}
                    {aside}
                </div>
            }
        >
            {sinAcceso && (
                <div className="p-3 mb-2 text-sm rounded-control bg-surface-alt border border-border text-muted">
                    {disabledMessage}
                </div>
            )}

            {mensajesAlerta.length > 0 && <Alert>{mensajesAlerta.join(' · ')}</Alert>}
            {excedeMaximo && (
                <p className="text-sm text-danger">
                    Este documento tiene {(initialRows?.length || 0)} líneas, más del máximo de {maxRows}; no se puede editar desde aquí.
                </p>
            )}
            {aviso && <p className="text-sm text-danger">{aviso}</p>}

            <div className={`border border-border rounded-card overflow-hidden ${sinAcceso ? 'opacity-60' : ''}`}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-table-head-bg border-b-2 border-border-control">
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-40">Código</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-28">Cantidad</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border">Descripción</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-32">Volumen (m³)</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-28">Peso (kg)</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text w-14" aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila, indice) => {
                                const error = errorFila(fila, filas);
                                const resaltar = fila.estado === 'invalido' ||
                                    (fila.estado === 'ok' && Boolean(error));
                                const cantidad = aNumero(fila.cantidad);
                                const volumen = fila.producto ? fila.producto.volumen_m3 * cantidad : null;
                                const peso = fila.producto ? fila.producto.peso_kg * cantidad : null;

                                return (
                                    <tr
                                        key={fila.key}
                                        className={`border-b border-border last:border-0 transition-colors ${resaltar ? 'bg-danger-light' : 'hover:bg-surface-hover'}`}
                                    >
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'codigo')}
                                                type="text"
                                                value={fila.codigo}
                                                onChange={(e) => manejarCodigoChange(fila.key, e.target.value)}
                                                onKeyDown={(e) => manejarCodigoEnter(e, fila)}
                                                onBlur={(e) => manejarCodigoBlur(e, fila)}
                                                onPaste={(e) => manejarPegado(e, indice)}
                                                disabled={sinAcceso}
                                                autoComplete="off"
                                                spellCheck={false}
                                                placeholder={indice === 0 ? 'Código' : ''}
                                                className={`${resaltar ? celdaEditableResaltadaClase : inputBase} font-mono`}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'cantidad')}
                                                type="number"
                                                min="1"
                                                step="1"
                                                value={fila.cantidad}
                                                onChange={(e) => manejarCantidadChange(fila.key, e.target.value)}
                                                onKeyDown={(e) => manejarCantidadEnter(e, fila, indice)}
                                                onPaste={(e) => manejarPegado(e, indice)}
                                                disabled={sinAcceso}
                                                className={`${resaltar ? celdaEditableResaltadaClase : inputBase} text-right`}
                                            />
                                        </td>
                                        <td className={`px-2 py-1.5 border-r border-border ${resaltar ? '' : 'bg-surface-alt'}`}>
                                            {fila.producto ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate block max-w-md" title={fila.producto.descripcion}>
                                                        {fila.producto.descripcion}
                                                    </span>
                                                    {error && (
                                                        <span className="text-xs text-danger whitespace-nowrap">{error}</span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className={error ? (fila.estado === 'invalido' ? 'text-danger' : 'text-muted') : 'text-muted'}>
                                                    {error || '—'}
                                                </span>
                                            )}
                                        </td>
                                        <td className={`px-2 py-1.5 border-r border-border text-right tabular-nums ${resaltar ? '' : 'bg-surface-alt'}`}>
                                            {volumen === null ? '—' : volumen.toFixed(6)}
                                        </td>
                                        <td className={`px-2 py-1.5 border-r border-border text-right tabular-nums ${resaltar ? '' : 'bg-surface-alt'}`}>
                                            {peso === null ? '—' : peso.toFixed(2)}
                                        </td>
                                        <td className={`px-1 py-1 text-center ${resaltar ? '' : 'bg-surface-alt'}`}>
                                            <button
                                                type="button"
                                                onClick={() => eliminarFila(fila.key)}
                                                disabled={sinAcceso}
                                                title="Eliminar fila"
                                                className="p-1 text-muted hover:text-danger transition-colors disabled:opacity-40"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot className="bg-table-head-bg border-t-2 border-border-control">
                            <tr>
                                <td className="px-2 py-2 text-right font-semibold border-r border-border">Totales</td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums border-r border-border">{totalCantidad}</td>
                                <td className="border-r border-border" />
                                <td className="px-2 py-2 text-right font-semibold tabular-nums border-r border-border">{totalVolumen.toFixed(6)} m³</td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums border-r border-border">{totalPeso.toFixed(2)} kg</td>
                                <td />
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            <div className={`flex flex-wrap items-center gap-2 ${sinAcceso ? 'opacity-50 pointer-events-none' : ''}`}>
                <Button onClick={agregarFilas} disabled={sinAcceso || filas.length >= maxRows}>
                    <Plus className="w-4 h-4" />
                    Añadir filas
                </Button>
                <Input
                    type="number"
                    min="1"
                    max={maxRows}
                    value={cantidadAgregar}
                    onChange={(e) => setCantidadAgregar(e.target.value)}
                    disabled={sinAcceso}
                    className="w-20"
                />
                <span className="text-sm text-muted">filas vacías al final</span>
                <span className="text-sm text-muted sm:ml-auto">{filas.length} / {maxRows} filas</span>
            </div>
        </Section>
    );
}
