import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Save, RefreshCw } from 'lucide-react';
import api from '../../api/axios';
import { Section } from '../ui/Section';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Input } from '../ui/Field';
import { celdaEditableClase, celdaEditableResaltadaClase } from '../ui/gridStyles';

const MIN_ROWS = 10;
const MAX_ROWS = 100;
const CANTIDAD_POR_DEFECTO = 10;

const COLUMNAS = [
    'ubicacion_origen',
    'proveedor',
    'codigo',
    'cantidad',
    'ubicacion_destino',
];

let filaSeq = 0;

const nuevaFila = (datos = {}) => ({
    key: `masivo-${++filaSeq}`,
    ubicacion_origen: datos.ubicacion_origen ?? '',
    proveedor: datos.proveedor ?? '',
    codigo: datos.codigo ?? '',
    cantidad: datos.cantidad ?? '',
    ubicacion_destino: datos.ubicacion_destino ?? '',
    error: datos.error ?? '',
    validada: datos.validada ?? false,
});

const filasVacias = (n) => Array.from({ length: n }, () => nuevaFila());

const normalizarTexto = (valor) => String(valor ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const normalizarRuc = (valor) => String(valor ?? '').trim().toLowerCase().replace(/[\s-]/g, '');

const normalizarCantidad = (valor) => {
    const texto = String(valor ?? '').trim().replace(/\s/g, '');
    if (!texto) return '';
    const numero = Number(texto.replace(',', '.'));
    return Number.isFinite(numero) && Number.isInteger(numero) && numero > 0
        ? String(numero)
        : texto;
};

const esFilaVacia = (fila) => COLUMNAS.every((campo) => !String(fila[campo] ?? '').trim());

const resolverProveedor = (valor, porRuc, porNombre) => {
    const texto = String(valor ?? '').trim();
    if (!texto) return { proveedor: null, error: 'es obligatorio' };

    const proveedorPorRuc = porRuc.get(normalizarRuc(texto));
    if (proveedorPorRuc) return { proveedor: proveedorPorRuc, error: '' };

    const coincidencias = porNombre.get(normalizarTexto(texto)) || [];
    if (coincidencias.length === 1) return { proveedor: coincidencias[0], error: '' };
    if (coincidencias.length > 1) return { proveedor: null, error: 'es ambiguo, use el RUC' };
    return { proveedor: null, error: 'no encontrado' };
};

export default function TransferenciasMasivas({ ubicaciones = [], proveedores = [] }) {
    const [filas, setFilas] = useState(() => filasVacias(MIN_ROWS));
    const [cantidadAgregar, setCantidadAgregar] = useState(String(CANTIDAD_POR_DEFECTO));
    const [procesando, setProcesando] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [aviso, setAviso] = useState('');
    const [resumen, setResumen] = useState(null);

    const inputsRef = useRef(new Map());

    const ubicacionesPorCodigo = useMemo(() => {
        const mapa = new Map();
        for (const ubicacion of ubicaciones) {
            const codigo = normalizarTexto(ubicacion.codigo_ubicacion);
            if (codigo && !mapa.has(codigo)) mapa.set(codigo, ubicacion);
        }
        return mapa;
    }, [ubicaciones]);

    const proveedoresPorRuc = useMemo(() => {
        const mapa = new Map();
        for (const proveedor of proveedores) {
            const ruc = normalizarRuc(proveedor.ruc_ci);
            if (ruc && !mapa.has(ruc)) mapa.set(ruc, proveedor);
        }
        return mapa;
    }, [proveedores]);

    const proveedoresPorNombre = useMemo(() => {
        const mapa = new Map();
        for (const proveedor of proveedores) {
            const nombre = normalizarTexto(proveedor.razon_social_nombre);
            if (!nombre) continue;
            if (!mapa.has(nombre)) mapa.set(nombre, []);
            mapa.get(nombre).push(proveedor);
        }
        return mapa;
    }, [proveedores]);

    const analisis = useMemo(() => {
        const errores = {};
        const resueltas = [];

        for (const fila of filas) {
            if (esFilaVacia(fila)) continue;

            const motivos = [];
            const origenTexto = fila.ubicacion_origen.trim();
            const destinoTexto = fila.ubicacion_destino.trim();
            const codigo = fila.codigo.trim();
            const cantidadTexto = String(fila.cantidad ?? '').trim();

            const origen = origenTexto
                ? ubicacionesPorCodigo.get(normalizarTexto(origenTexto))
                : null;
            if (!origenTexto) motivos.push('Ubicación origen: es obligatoria');
            else if (!origen) motivos.push('Ubicación origen: no encontrada');

            const { proveedor, error: errorProveedor } = resolverProveedor(
                fila.proveedor,
                proveedoresPorRuc,
                proveedoresPorNombre
            );
            if (errorProveedor) motivos.push(`Proveedor: ${errorProveedor}`);

            if (!codigo) motivos.push('Código: es obligatorio');
            else if (codigo.length > 50) motivos.push('Código: máximo 50 caracteres');

            const cantidad = Number(cantidadTexto);
            if (!cantidadTexto) motivos.push('Cantidad: es obligatoria');
            else if (!Number.isInteger(cantidad) || cantidad <= 0) {
                motivos.push('Cantidad: debe ser un entero mayor que 0');
            }

            const destino = destinoTexto
                ? ubicacionesPorCodigo.get(normalizarTexto(destinoTexto))
                : null;
            if (!destinoTexto) motivos.push('Ubicación destino: es obligatoria');
            else if (!destino) motivos.push('Ubicación destino: no encontrada');

            if (origen && destino && origen.id === destino.id) {
                motivos.push('Ubicación destino: debe ser distinta de la origen');
            }

            if (motivos.length > 0) {
                errores[fila.key] = motivos.join(' · ');
                continue;
            }

            resueltas.push({
                key: fila.key,
                origen,
                destino,
                proveedor,
                codigo,
                cantidad,
            });
        }

        return { errores, resueltas };
    }, [filas, ubicacionesPorCodigo, proveedoresPorRuc, proveedoresPorNombre]);

    const grupos = useMemo(() => {
        const porClave = new Map();
        const resultado = [];

        for (const item of analisis.resueltas) {
            const clave = `${item.origen.id}|${item.proveedor.id}|${item.codigo.toLowerCase()}|${item.destino.id}`;
            if (porClave.has(clave)) {
                const indice = porClave.get(clave);
                resultado[indice] = {
                    ...resultado[indice],
                    cantidadTotal: resultado[indice].cantidadTotal + item.cantidad,
                    filas: [...resultado[indice].filas, item.key],
                };
            } else {
                porClave.set(clave, resultado.length);
                resultado.push({
                    origen: item.origen,
                    destino: item.destino,
                    proveedor: item.proveedor,
                    codigo: item.codigo,
                    cantidadTotal: item.cantidad,
                    filas: [item.key],
                });
            }
        }

        return resultado;
    }, [analisis.resueltas]);

    const filasConDatos = useMemo(
        () => filas.filter((fila) => !esFilaVacia(fila)).length,
        [filas]
    );
    const hayDatosSinProcesar = filasConDatos > 0;

    useEffect(() => {
        const manejarAntesDeCerrar = (evento) => {
            if (!hayDatosSinProcesar || procesando) return;
            evento.preventDefault();
            evento.returnValue = '';
        };
        window.addEventListener('beforeunload', manejarAntesDeCerrar);
        return () => window.removeEventListener('beforeunload', manejarAntesDeCerrar);
    }, [hayDatosSinProcesar, procesando]);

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

    const marcarValidada = (key) => {
        setFilas((previas) => previas.map((fila) =>
            fila.key === key && !fila.validada ? { ...fila, validada: true } : fila
        ));
    };

    const actualizarCelda = (key, campo, valor) => {
        setErrorMsg('');
        setResumen(null);
        setFilas((previas) => previas.map((fila) =>
            fila.key === key
                ? { ...fila, [campo]: valor, error: '', validada: false }
                : fila
        ));
    };

    const manejarCambio = (evento, key, campo) => {
        const valor = campo === 'cantidad'
            ? normalizarCantidad(evento.target.value)
            : evento.target.value;
        actualizarCelda(key, campo, valor);
    };

    const manejarBlur = (evento, key) => {
        const dentroMismaFila = Boolean(
            evento.relatedTarget && evento.currentTarget.closest('tr')?.contains(evento.relatedTarget)
        );
        if (!dentroMismaFila) marcarValidada(key);
    };

    const manejarEnter = (evento, indice, campo) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();

        if (indice < filas.length - 1) {
            enfocar(filas[indice + 1].key, campo);
            return;
        }
        if (filas.length >= MAX_ROWS) return;

        const nueva = nuevaFila();
        setFilas((previas) => [...previas, nueva]);
        enfocar(nueva.key, campo);
    };

    const manejarPegado = (evento, filaIndice, columnaIndice) => {
        const texto = evento.clipboardData?.getData('text') ?? '';
        if (!texto.includes('\n') && !texto.includes('\t')) return;

        evento.preventDefault();

        const lineas = texto.replace(/\r/g, '').split('\n');
        if (lineas.length && lineas[lineas.length - 1] === '') lineas.pop();
        if (lineas.length === 0) return;

        setErrorMsg('');
        setResumen(null);

        if (filaIndice + lineas.length > MAX_ROWS) {
            setAviso(`Se pegaron solo ${MAX_ROWS - filaIndice} filas por el límite de ${MAX_ROWS}.`);
        } else {
            setAviso('');
        }

        setFilas((previas) => {
            const nuevas = previas.map((fila) => ({ ...fila }));

            lineas.forEach((linea, i) => {
                const destino = filaIndice + i;
                if (destino >= MAX_ROWS) return;

                while (nuevas.length <= destino && nuevas.length < MAX_ROWS) {
                    nuevas.push(nuevaFila());
                }
                if (destino >= nuevas.length) return;

                const celdas = linea.split('\t');
                let tieneDatos = false;
                celdas.forEach((celda, j) => {
                    const columna = columnaIndice + j;
                    if (columna >= COLUMNAS.length) return;

                    const campo = COLUMNAS[columna];
                    const valor = campo === 'cantidad'
                        ? normalizarCantidad(celda)
                        : celda.trim();

                    if (valor !== '') {
                        nuevas[destino][campo] = valor;
                        nuevas[destino].error = '';
                        tieneDatos = true;
                    }
                });
                if (tieneDatos) nuevas[destino].validada = true;
            });

            return nuevas;
        });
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
        setResumen(null);
        setFilas((previas) => {
            const restantes = previas.filter((fila) => fila.key !== key);
            while (restantes.length < MIN_ROWS) restantes.push(nuevaFila());
            return restantes;
        });
    };

    const limpiarTodo = () => {
        if (hayDatosSinProcesar && !window.confirm('Hay filas con datos sin procesar. ¿Deseas limpiar la grilla?')) {
            return;
        }
        setFilas(filasVacias(MIN_ROWS));
        setErrorMsg('');
        setAviso('');
        setResumen(null);
    };

    const procesar = async () => {
        setErrorMsg('');
        setAviso('');
        setResumen(null);

        const filasMarcadas = filas.map((fila) =>
            esFilaVacia(fila) ? fila : { ...fila, validada: true }
        );
        setFilas(filasMarcadas);

        if (grupos.length === 0) {
            setErrorMsg('No hay filas válidas para procesar. Revise las observaciones.');
            return;
        }

        const filasInvalidas = filasConDatos - analisis.resueltas.length;
        const fusionadas = analisis.resueltas.length - grupos.length;

        setProcesando(true);
        try {
            const respuesta = await api.post('/almacenamiento/transferencias/bulk', {
                items: grupos.map((grupo) => ({
                    ubicacion_origen_id: grupo.origen.id,
                    ubicacion_destino_id: grupo.destino.id,
                    proveedor_id: grupo.proveedor.id,
                    codigo: grupo.codigo,
                    cantidad: grupo.cantidadTotal,
                })),
            });

            const transferidas = respuesta.data?.transferidas ?? 0;
            const rechazadas = respuesta.data?.rechazadas ?? [];

            const motivoPorGrupo = new Map();
            for (const rechazo of rechazadas) {
                const indice = Number(rechazo.fila) - 1;
                if (Number.isInteger(indice) && indice >= 0 && indice < grupos.length) {
                    motivoPorGrupo.set(indice, rechazo.motivo || 'Rechazada');
                }
            }

            const exitosas = new Set();
            const motivoPorFila = new Map();
            grupos.forEach((grupo, indice) => {
                if (motivoPorGrupo.has(indice)) {
                    grupo.filas.forEach((key) => motivoPorFila.set(key, motivoPorGrupo.get(indice)));
                } else {
                    grupo.filas.forEach((key) => exitosas.add(key));
                }
            });

            setFilas((previas) => {
                const restantes = previas
                    .filter((fila) => !exitosas.has(fila.key))
                    .map((fila) => (
                        motivoPorFila.has(fila.key)
                            ? { ...fila, error: motivoPorFila.get(fila.key), validada: true }
                            : fila
                    ));
                while (restantes.length < MIN_ROWS) restantes.push(nuevaFila());
                return restantes;
            });

            const partes = [`${transferidas} transferencias realizadas`];
            if (rechazadas.length > 0) partes.push(`${rechazadas.length} rechazadas`);
            if (filasInvalidas > 0) partes.push(`${filasInvalidas} filas con errores sin procesar`);
            if (fusionadas > 0) partes.push(`${fusionadas} filas fusionadas`);

            setResumen({
                texto: partes.join(', '),
                variant: rechazadas.length > 0 || filasInvalidas > 0 ? 'danger' : 'success',
            });
        } catch (err) {
            setErrorMsg(err.response?.data?.detail || 'Ocurrió un error al procesar las transferencias.');
        } finally {
            setProcesando(false);
        }
    };

    return (
        <Section
            title="Transferencias masivas"
            aside={<span className="text-sm text-muted">{filas.length} / {MAX_ROWS} filas</span>}
        >
            {errorMsg && <Alert>{errorMsg}</Alert>}
            {resumen && (
                <Alert variant={resumen.variant === 'danger' ? 'danger' : 'success'}>
                    {resumen.texto}
                </Alert>
            )}
            {aviso && <p className="text-sm text-danger">{aviso}</p>}

            <div className="text-sm text-muted space-y-1">
                <p>
                    Pegue desde Excel en el orden: ubicación origen, proveedor, código, cantidad y ubicación destino.
                </p>
                <p>
                    El proveedor puede ser RUC o nombre exacto. Las ubicaciones se identifican por su código completo.
                    Las filas repetidas se fusionan sumando cantidades.
                </p>
            </div>

            <div className="border border-border rounded-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-table-head-bg border-b-2 border-border-control">
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-32">Ubicación origen</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border min-w-56">Proveedor</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-36">Código</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-24">Cantidad</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-32">Ubicación destino</th>
                                <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border min-w-64">Observación</th>
                                <th className="px-1 py-2.5 text-center text-sm font-semibold text-app-text w-12" aria-label="Acciones" />
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((fila, indice) => {
                                const mensaje = fila.error || (fila.validada ? analisis.errores[fila.key] : '') || '';
                                return (
                                    <tr
                                        key={fila.key}
                                        className={`border-b border-border last:border-0 transition-colors ${mensaje ? 'bg-danger-light' : 'hover:bg-surface-hover'}`}
                                    >
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'ubicacion_origen')}
                                                type="text"
                                                value={fila.ubicacion_origen}
                                                onChange={(e) => manejarCambio(e, fila.key, 'ubicacion_origen')}
                                                onKeyDown={(e) => manejarEnter(e, indice, 'ubicacion_origen')}
                                                onBlur={(e) => manejarBlur(e, fila.key)}
                                                onPaste={(e) => manejarPegado(e, indice, 0)}
                                                disabled={procesando}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} font-mono`}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'proveedor')}
                                                type="text"
                                                value={fila.proveedor}
                                                onChange={(e) => manejarCambio(e, fila.key, 'proveedor')}
                                                onKeyDown={(e) => manejarEnter(e, indice, 'proveedor')}
                                                onBlur={(e) => manejarBlur(e, fila.key)}
                                                onPaste={(e) => manejarPegado(e, indice, 1)}
                                                disabled={procesando}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className={mensaje ? celdaEditableResaltadaClase : celdaEditableClase}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'codigo')}
                                                type="text"
                                                value={fila.codigo}
                                                onChange={(e) => manejarCambio(e, fila.key, 'codigo')}
                                                onKeyDown={(e) => manejarEnter(e, indice, 'codigo')}
                                                onBlur={(e) => manejarBlur(e, fila.key)}
                                                onPaste={(e) => manejarPegado(e, indice, 2)}
                                                disabled={procesando}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} font-mono`}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'cantidad')}
                                                type="text"
                                                inputMode="numeric"
                                                value={fila.cantidad}
                                                onChange={(e) => manejarCambio(e, fila.key, 'cantidad')}
                                                onKeyDown={(e) => manejarEnter(e, indice, 'cantidad')}
                                                onBlur={(e) => manejarBlur(e, fila.key)}
                                                onPaste={(e) => manejarPegado(e, indice, 3)}
                                                disabled={procesando}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} text-right tabular-nums`}
                                            />
                                        </td>
                                        <td className="p-0 border-r border-border">
                                            <input
                                                ref={registrarRef(fila.key, 'ubicacion_destino')}
                                                type="text"
                                                value={fila.ubicacion_destino}
                                                onChange={(e) => manejarCambio(e, fila.key, 'ubicacion_destino')}
                                                onKeyDown={(e) => manejarEnter(e, indice, 'ubicacion_destino')}
                                                onBlur={(e) => manejarBlur(e, fila.key)}
                                                onPaste={(e) => manejarPegado(e, indice, 4)}
                                                disabled={procesando}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} font-mono`}
                                            />
                                        </td>
                                        <td className={`px-2 py-1.5 border-r border-border whitespace-normal break-words ${mensaje ? '' : 'bg-surface-alt'}`}>
                                            {mensaje ? (
                                                <span className="text-xs text-danger">{mensaje}</span>
                                            ) : (
                                                <span className="text-muted">—</span>
                                            )}
                                        </td>
                                        <td className={`px-1 py-1 text-center ${mensaje ? '' : 'bg-surface-alt'}`}>
                                            <button
                                                type="button"
                                                onClick={() => eliminarFila(fila.key)}
                                                disabled={procesando}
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
                    </table>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={agregarFilas} disabled={procesando || filas.length >= MAX_ROWS}>
                    <Plus className="w-4 h-4" />
                    Añadir filas
                </Button>
                <Input
                    type="number"
                    min="1"
                    max={MAX_ROWS}
                    value={cantidadAgregar}
                    onChange={(e) => setCantidadAgregar(e.target.value)}
                    disabled={procesando}
                    className="w-20"
                />
                <span className="text-sm text-muted">filas vacías al final</span>
            </div>

            <div className="sticky bottom-0 z-10 -mx-5 px-5 py-3 bg-app-bg border-t border-border flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted">{filas.length} / {MAX_ROWS} filas</span>
                <div className="ml-auto flex items-center gap-2">
                    <Button onClick={limpiarTodo} disabled={procesando || !hayDatosSinProcesar}>
                        Limpiar
                    </Button>
                    <Button
                        variant="primary"
                        onClick={procesar}
                        disabled={procesando || grupos.length === 0}
                    >
                        {procesando ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {procesando ? 'Procesando...' : 'Procesar transferencias'}
                    </Button>
                </div>
            </div>
        </Section>
    );
}
