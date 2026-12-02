import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '../ui/Section';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Alert } from '../ui/Alert';
import api from '../../api/axios';

const MIN_ROWS = 10;
const MAX_ROWS = 500;
const CANTIDAD_POR_DEFECTO = 10;

let filaSeq = 0;
const nuevaFila = () => ({
    key: `fila-${++filaSeq}`,
    codigo: '',
    cantidad: '',
    producto: null,
    estado: 'vacio',
    error: '',
});
const filasVacias = (n) => Array.from({ length: n }, nuevaFila);
const normalizar = (valor) => (valor || '').trim().toLowerCase();
const aNumero = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
};
const cantidadValida = (valor) => {
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0;
};

const inputBase =
    'w-full bg-transparent px-2 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary/40 disabled:bg-surface-alt disabled:text-muted';

export default function IngresoItemsTable({ proveedorId, setDetalles, onValidChange }) {
    const [filas, setFilas] = useState(() => filasVacias(MIN_ROWS));
    const [cantidadAgregar, setCantidadAgregar] = useState(String(CANTIDAD_POR_DEFECTO));
    const [resolviendo, setResolviendo] = useState(false);
    const [aviso, setAviso] = useState('');

    const inputsRef = useRef(new Map());
    const enVueloRef = useRef(new Set());
    const proveedorRef = useRef(proveedorId);

    const sinProveedor = !proveedorId;

    // Al cambiar de proveedor se limpia la grilla y vuelve a las 10 filas iniciales.
    useEffect(() => {
        if (proveedorRef.current === proveedorId) return;
        proveedorRef.current = proveedorId;
        setFilas(filasVacias(MIN_ROWS));
        setAviso('');
    }, [proveedorId]);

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

    const resolverCodigos = useCallback(async (codigos) => {
        const unicos = [];
        const vistos = new Set();
        for (const codigo of codigos) {
            const valor = (codigo || '').trim();
            if (!valor) continue;
            const clave = valor.toLowerCase();
            if (vistos.has(clave)) continue;
            vistos.add(clave);
            unicos.push(valor);
        }
        if (unicos.length === 0) return new Map();

        const res = await api.post('/maestros/productos/resolver', { codigos: unicos });
        const mapa = new Map();
        for (const item of res.data || []) {
            mapa.set(normalizar(item.codigo), item);
        }
        return mapa;
    }, []);

    const aplicarResultado = useCallback((fila, item) => {
        if (!item || !item.encontrado) {
            return { ...fila, producto: null, estado: 'invalido', error: 'Código no encontrado' };
        }
        if (proveedorId && String(item.proveedor_id) !== String(proveedorId)) {
            return { ...fila, producto: null, estado: 'invalido', error: 'No corresponde al proveedor' };
        }
        return {
            ...fila,
            codigo: item.codigo,
            producto: {
                id: item.producto_id,
                codigo: item.codigo,
                descripcion: item.descripcion,
                volumen_m3: Number(item.volumen_m3) || 0,
                peso_kg: Number(item.peso_kg) || 0,
                proveedor_id: item.proveedor_id,
            },
            estado: 'ok',
            error: '',
        };
    }, [proveedorId]);

    const fusionarDuplicados = (filasActuales) => {
        const porCodigo = new Map();
        const resultado = [];
        for (const fila of filasActuales) {
            const clave = normalizar(fila.codigo);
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
        if (!codigo || !proveedorId) return false;

        const clave = codigo.toLowerCase();
        if (enVueloRef.current.has(clave)) return false;
        enVueloRef.current.add(clave);
        setResolviendo(true);
        try {
            const mapa = await resolverCodigos([codigo]);
            const item = mapa.get(clave);
            const esValido = Boolean(
                item &&
                item.encontrado &&
                (!proveedorId || String(item.proveedor_id) === String(proveedorId))
            );
            setFilas((previas) => {
                const actualizada = previas.map((f) => {
                    if (f.key !== fila.key || normalizar(f.codigo) !== clave) return f;
                    return aplicarResultado(f, item);
                });
                return fusionarDuplicados(actualizada);
            });
            return esValido;
        } catch {
            setFilas((previas) => previas.map((f) =>
                f.key === fila.key
                    ? { ...f, producto: null, estado: 'invalido', error: 'Error al buscar el código' }
                    : f
            ));
            return false;
        } finally {
            enVueloRef.current.delete(clave);
            setResolviendo(false);
        }
    }, [aplicarResultado, proveedorId, resolverCodigos]);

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
            const clave = normalizar(item.codigo);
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
                const itemResuelto = mapa.get(normalizar(item.codigo));
                const clave = normalizar(item.codigo);

                const existente = nuevas.findIndex((fila) => normalizar(fila.codigo) === clave);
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
                    if (nuevas.length >= MAX_ROWS) {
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

            while (nuevas.length < MIN_ROWS) nuevas.push(nuevaFila());

            if (seAlcanzoMaximo) {
                setAviso(`Se alcanzó el máximo de ${MAX_ROWS} filas; algunas filas pegadas no se agregaron.`);
            }
            return nuevas.slice(0, MAX_ROWS);
        });
    };

    const manejarPegado = (evento, filaInicio) => {
        if (sinProveedor) return;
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
        if (sinProveedor) return;

        const codigo = (evento.currentTarget.value || '').trim();
        if (!codigo) {
            const indice = filas.findIndex((f) => f.key === fila.key);
            if (indice >= 0 && indice < filas.length - 1) enfocar(filas[indice + 1].key, 'codigo');
            return;
        }

        const valido = await resolverFila({ key: fila.key, codigo });
        if (valido) enfocar(fila.key, 'cantidad');
    };

    const manejarCancelarEnter = (evento, fila, indice) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();

        if (indice < filas.length - 1) {
            enfocar(filas[indice + 1].key, 'codigo');
            return;
        }

        if (filas.length >= MAX_ROWS) return;
        const nueva = nuevaFila();
        setFilas((previas) => [...previas, nueva]);
        enfocar(nueva.key, 'codigo');
    };

    const manejarCodigoBlur = (evento, fila) => {
        if (sinProveedor) return;
        const codigo = (evento.currentTarget.value || '').trim();
        if (!codigo) return;
        if (fila.estado === 'ok' || fila.estado === 'invalido') return;
        resolverFila({ key: fila.key, codigo });
    };

    const agregarFilas = () => {
        const solicitadas = Math.min(
            Math.max(parseInt(cantidadAgregar, 10) || 1, 1),
            MAX_ROWS
        );
        if (filas.length >= MAX_ROWS) {
            setAviso(`Ya se alcanzó el máximo de ${MAX_ROWS} filas.`);
            return;
        }
        const disponibles = MAX_ROWS - filas.length;
        const agregar = Math.min(solicitadas, disponibles);
        setFilas((previas) => [...previas, ...filasVacias(agregar)]);
        setAviso(agregar < solicitadas ? `Solo se agregaron ${agregar} filas por el límite de ${MAX_ROWS}.` : '');
    };

    const eliminarFila = (key) => {
        setFilas((previas) => {
            const restantes = previas.filter((fila) => fila.key !== key);
            while (restantes.length < MIN_ROWS) restantes.push(nuevaFila());
            return restantes;
        });
    };

    const resumen = useMemo(() => {
        const validos = [];
        const invalidos = [];
        const cantidadErronea = [];
        const pendientes = [];

        for (const fila of filas) {
            const codigo = fila.codigo.trim();
            if (!codigo) continue;

            if (fila.estado === 'ok') {
                if (!cantidadValida(fila.cantidad)) cantidadErronea.push(fila);
                else validos.push(fila);
            } else if (fila.estado === 'invalido') {
                invalidos.push(fila);
            } else {
                pendientes.push(fila);
            }
        }

        return { validos, invalidos, cantidadErronea, pendientes };
    }, [filas]);

    useEffect(() => {
        const detalles = resumen.validos.map((fila) => {
            const cantidad = Number(fila.cantidad);
            return {
                producto_id: fila.producto.id,
                codigo: fila.producto.codigo,
                descripcion: fila.producto.descripcion,
                cantidad,
                volumen_total_m3: Number((fila.producto.volumen_m3 * cantidad).toFixed(6)),
                peso_total_kg: Number((fila.producto.peso_kg * cantidad).toFixed(2)),
            };
        });

        setDetalles(detalles);
        onValidChange?.(
            Boolean(proveedorId) &&
            detalles.length > 0 &&
            resumen.invalidos.length === 0 &&
            resumen.cantidadErronea.length === 0 &&
            resumen.pendientes.length === 0
        );
    }, [resumen, proveedorId, setDetalles, onValidChange]);

    const codigosInvalidos = resumen.invalidos.map((fila) => fila.codigo.trim());
    const mensajesAlerta = [];
    if (codigosInvalidos.length > 0) {
        const lista = codigosInvalidos.slice(0, 10).join(', ');
        const sufijo = codigosInvalidos.length > 10 ? '…' : '';
        mensajesAlerta.push(
            `${codigosInvalidos.length} ${codigosInvalidos.length === 1 ? 'código no válido' : 'códigos no válidos'}: ${lista}${sufijo}`
        );
    }
    if (resumen.cantidadErronea.length > 0) {
        mensajesAlerta.push(
            `${resumen.cantidadErronea.length} ${resumen.cantidadErronea.length === 1 ? 'fila tiene' : 'filas tienen'} cantidad vacía o 0`
        );
    }
    if (resumen.pendientes.length > 0) {
        mensajesAlerta.push(
            `${resumen.pendientes.length} ${resumen.pendientes.length === 1 ? 'código está' : 'códigos están'} sin validar (presiona Enter)`
        );
    }

    const errorFila = (fila) => {
        if (fila.estado === 'invalido') return fila.error || 'Código no encontrado';
        if (fila.estado === 'ok' && !cantidadValida(fila.cantidad)) return 'Cantidad vacía o 0';
        if (fila.estado === 'pending') return 'Presiona Enter para validar';
        return '';
    };

    const totalCantidad = resumen.validos.reduce((acc, fila) => acc + Number(fila.cantidad), 0);
    const totalVolumen = resumen.validos.reduce(
        (acc, fila) => acc + fila.producto.volumen_m3 * Number(fila.cantidad),
        0
    );
    const totalPeso = resumen.validos.reduce(
        (acc, fila) => acc + fila.producto.peso_kg * Number(fila.cantidad),
        0
    );

    return (
        <Section
            title="2. Detalle de ítems a ingresar"
            aside={
                <div className="flex items-center gap-2">
                    {resolviendo && <span className="text-sm text-muted">Resolviendo…</span>}
                    <Badge variant="warning">Destino automático: cuarentena</Badge>
                </div>
            }
        >
            {sinProveedor && (
                <div className="p-3 mb-2 text-sm rounded-control bg-surface-alt border border-border text-muted">
                    Selecciona un <strong>proveedor</strong> en los datos generales para habilitar la carga de productos.
                </div>
            )}

            {mensajesAlerta.length > 0 && <Alert>{mensajesAlerta.join(' · ')}</Alert>}
            {aviso && <p className="text-sm text-danger">{aviso}</p>}

            <div className={`border border-border rounded-card overflow-hidden ${sinProveedor ? 'opacity-60' : ''}`}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-surface-alt border-b border-border">
                                <th className="px-2 py-2 text-left text-sm font-semibold text-table-head w-40">Código</th>
                                <th className="px-2 py-2 text-right text-sm font-semibold text-table-head w-28">Cantidad</th>
                                <th className="px-2 py-2 text-left text-sm font-semibold text-table-head">Descripción</th>
                                <th className="px-2 py-2 text-right text-sm font-semibold text-table-head w-32">Volumen (m³)</th>
                                <th className="px-2 py-2 text-right text-sm font-semibold text-table-head w-28">Peso (kg)</th>
                                <th className="px-2 py-2 text-center text-sm font-semibold text-table-head w-14" aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila, indice) => {
                                const error = errorFila(fila);
                                const conError = fila.estado === 'invalido' ||
                                    (fila.estado === 'ok' && !cantidadValida(fila.cantidad));
                                const cantidad = Number(fila.cantidad) || 0;
                                const volumen = fila.producto ? fila.producto.volumen_m3 * cantidad : null;
                                const peso = fila.producto ? fila.producto.peso_kg * cantidad : null;

                                return (
                                    <tr
                                        key={fila.key}
                                        className={`border-b border-row-border last:border-0 transition-colors ${conError ? 'bg-danger-light' : 'hover:bg-surface-hover'}`}
                                    >
                                        <td className="p-0 border-r border-row-border">
                                            <input
                                                ref={registrarRef(fila.key, 'codigo')}
                                                type="text"
                                                value={fila.codigo}
                                                onChange={(e) => manejarCodigoChange(fila.key, e.target.value)}
                                                onKeyDown={(e) => manejarCodigoEnter(e, fila)}
                                                onBlur={(e) => manejarCodigoBlur(e, fila)}
                                                onPaste={(e) => manejarPegado(e, indice)}
                                                disabled={sinProveedor}
                                                autoComplete="off"
                                                spellCheck={false}
                                                placeholder={indice === 0 ? 'Código' : ''}
                                                className={`${inputBase} font-mono`}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-row-border">
                                            <input
                                                ref={registrarRef(fila.key, 'cantidad')}
                                                type="number"
                                                min="1"
                                                step="1"
                                                value={fila.cantidad}
                                                onChange={(e) => manejarCantidadChange(fila.key, e.target.value)}
                                                onKeyDown={(e) => manejarCancelarEnter(e, fila, indice)}
                                                onPaste={(e) => manejarPegado(e, indice)}
                                                disabled={sinProveedor}
                                                className={`${inputBase} text-right`}
                                            />
                                        </td>
                                        <td className="px-2 py-1.5 border-r border-row-border">
                                            {fila.producto ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate block max-w-md" title={fila.producto.descripcion}>
                                                        {fila.producto.descripcion}
                                                    </span>
                                                    {!cantidadValida(fila.cantidad) && (
                                                        <span className="text-xs text-danger whitespace-nowrap">Cantidad vacía o 0</span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className={error ? (fila.estado === 'invalido' ? 'text-danger' : 'text-muted') : 'text-muted'}>
                                                    {error || '—'}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-2 py-1.5 border-r border-row-border text-right tabular-nums">
                                            {volumen === null ? '—' : volumen.toFixed(6)}
                                        </td>
                                        <td className="px-2 py-1.5 border-r border-row-border text-right tabular-nums">
                                            {peso === null ? '—' : peso.toFixed(2)}
                                        </td>
                                        <td className="px-1 py-1 text-center">
                                            <button
                                                type="button"
                                                onClick={() => eliminarFila(fila.key)}
                                                disabled={sinProveedor}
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
                        <tfoot className="bg-surface-alt border-t border-border">
                            <tr>
                                <td className="px-2 py-2 text-right font-semibold">Totales</td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums">{totalCantidad}</td>
                                <td />
                                <td className="px-2 py-2 text-right font-semibold tabular-nums">{totalVolumen.toFixed(6)} m³</td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums">{totalPeso.toFixed(2)} kg</td>
                                <td />
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            <div className={`flex flex-wrap items-center gap-2 ${sinProveedor ? 'opacity-50 pointer-events-none' : ''}`}>
                <Button onClick={agregarFilas} disabled={sinProveedor || filas.length >= MAX_ROWS}>
                    <Plus className="w-4 h-4" />
                    Añadir filas
                </Button>
                <input
                    type="number"
                    min="1"
                    max={MAX_ROWS}
                    value={cantidadAgregar}
                    onChange={(e) => setCantidadAgregar(e.target.value)}
                    disabled={sinProveedor}
                    className="w-20 px-2 py-2 text-sm text-app-text bg-surface border border-border rounded-control outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-surface-alt disabled:text-muted"
                />
                <span className="text-sm text-muted">filas vacías al final</span>
                <span className="text-sm text-muted sm:ml-auto">{filas.length} / {MAX_ROWS} filas</span>
            </div>
        </Section>
    );
}
