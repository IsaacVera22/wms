import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ListPlus, Plus, Trash2, Save, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { Field, Input, Select } from '../components/ui/Field';
import { celdaEditableClase, celdaEditableResaltadaClase } from '../components/ui/gridStyles';
import api from '../api/axios';
import { formatVolume } from '../utils/format';

const MIN_ROWS = 10;
const MAX_ROWS = 100;
const CANTIDAD_POR_DEFECTO = 10;

const COLUMNAS = [
    { campo: 'codigo', tipo: 'texto' },
    { campo: 'descripcion', tipo: 'texto' },
    { campo: 'alto_cm', tipo: 'numero' },
    { campo: 'largo_cm', tipo: 'numero' },
    { campo: 'ancho_cm', tipo: 'numero' },
    { campo: 'peso_kg', tipo: 'numero' },
];

const CAMPOS_NUMERICOS = ['alto_cm', 'largo_cm', 'ancho_cm', 'peso_kg'];

const ETIQUETAS = {
    alto_cm: 'Alto',
    largo_cm: 'Largo',
    ancho_cm: 'Ancho',
    peso_kg: 'Peso',
};

let filaSeq = 0;

const nuevaFila = (datos = {}) => ({
    key: `fila-${++filaSeq}`,
    codigo: datos.codigo ?? '',
    descripcion: datos.descripcion ?? '',
    alto_cm: datos.alto_cm ?? '',
    largo_cm: datos.largo_cm ?? '',
    ancho_cm: datos.ancho_cm ?? '',
    peso_kg: datos.peso_kg ?? '',
    error: datos.error ?? '',
    validada: datos.validada ?? false,
});

const filasVacias = (n) => Array.from({ length: n }, () => nuevaFila());

const normalizarNumero = (valor) => {
    let texto = String(valor ?? '').replace(/\s/g, '');
    if (!texto) return '';
    const tieneComa = texto.includes(',');
    const tienePunto = texto.includes('.');
    if (tieneComa && tienePunto) {
        if (texto.lastIndexOf(',') > texto.lastIndexOf('.')) {
            texto = texto.replace(/\./g, '').replace(',', '.');
        } else {
            texto = texto.replace(/,/g, '');
        }
    } else if (tieneComa) {
        texto = texto.replace(',', '.');
    }
    return texto;
};

const numeroPositivo = (valor) => {
    const texto = String(valor ?? '').trim();
    if (!texto) return null;
    const numero = Number(texto);
    return Number.isFinite(numero) && numero > 0 ? numero : null;
};

const esFilaVacia = (fila) =>
    !fila.codigo.trim() &&
    !fila.descripcion.trim() &&
    CAMPOS_NUMERICOS.every((campo) => !String(fila[campo] ?? '').trim());

const volumenFila = (fila) => {
    const alto = numeroPositivo(fila.alto_cm);
    const largo = numeroPositivo(fila.largo_cm);
    const ancho = numeroPositivo(fila.ancho_cm);
    if (alto === null || largo === null || ancho === null) return '—';
    return formatVolume((alto * largo * ancho) / 1000000);
};

export default function ProductosCargaMasiva() {
    const navigate = useNavigate();

    const [proveedores, setProveedores] = useState([]);
    const [proveedorId, setProveedorId] = useState('');
    const [filas, setFilas] = useState(() => filasVacias(MIN_ROWS));
    const [cantidadAgregar, setCantidadAgregar] = useState(String(CANTIDAD_POR_DEFECTO));
    const [aviso, setAviso] = useState('');
    const [error, setError] = useState('');
    const [resumen, setResumen] = useState(null);
    const [loading, setLoading] = useState(false);

    const inputsRef = useRef(new Map());

    useEffect(() => {
        const cargarProveedores = async () => {
            try {
                const respuesta = await api.get('/maestros/entidades?rol=proveedor&solo_activas=true');
                setProveedores(respuesta.data);
            } catch (err) {
                console.error('Error al cargar proveedores:', err);
            }
        };
        cargarProveedores();
    }, []);

    const erroresCliente = useMemo(() => {
        const mapa = {};
        const vistos = new Map();

        for (const fila of filas) {
            if (esFilaVacia(fila)) continue;

            const motivos = [];
            const codigo = fila.codigo.trim();

            if (!codigo) motivos.push('Código: es obligatorio');
            else if (codigo.length > 50) motivos.push('Código: máximo 50 caracteres');

            if (!fila.descripcion.trim()) motivos.push('Descripción: es obligatoria');

            for (const campo of CAMPOS_NUMERICOS) {
                if (numeroPositivo(fila[campo]) === null) {
                    motivos.push(`${ETIQUETAS[campo]}: debe ser mayor que 0`);
                }
            }

            if (codigo) {
                const clave = codigo.toLowerCase();
                if (vistos.has(clave)) motivos.push('Código duplicado en la grilla');
                else vistos.set(clave, fila.key);
            }

            if (motivos.length > 0) mapa[fila.key] = motivos.join(' · ');
        }

        return mapa;
    }, [filas]);

    const validas = useMemo(
        () => filas.filter((fila) => !esFilaVacia(fila) && !erroresCliente[fila.key]),
        [filas, erroresCliente]
    );

    const hayDatosSinGuardar = useMemo(
        () => filas.some((fila) => !esFilaVacia(fila)),
        [filas]
    );

    useEffect(() => {
        const manejarAntesDeCerrar = (evento) => {
            if (!hayDatosSinGuardar) return;
            evento.preventDefault();
            evento.returnValue = '';
        };
        window.addEventListener('beforeunload', manejarAntesDeCerrar);
        return () => window.removeEventListener('beforeunload', manejarAntesDeCerrar);
    }, [hayDatosSinGuardar]);

    const irAlCatalogo = () => {
        if (hayDatosSinGuardar && !window.confirm('Hay filas con datos sin guardar. ¿Deseas salir de todos modos?')) {
            return;
        }
        navigate('/maestros/productos');
    };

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

    const actualizarCelda = (key, campo, valor) => {
        setFilas((previas) => previas.map((fila) =>
            fila.key === key ? { ...fila, [campo]: valor, error: '' } : fila
        ));
    };

    const marcarValidada = (key) => {
        setFilas((previas) => previas.map((fila) =>
            fila.key === key && !fila.validada ? { ...fila, validada: true } : fila
        ));
    };

    const codigoDuplicadoEnGrilla = (key, codigo) => {
        const clave = codigo.trim().toLowerCase();
        if (!clave) return false;
        return filas.some((fila) =>
            fila.key !== key && fila.codigo.trim().toLowerCase() === clave
        );
    };

    const manejarBlur = (evento, key, campo) => {
        const filaActual = filas.find((fila) => fila.key === key);

        if (campo === 'codigo' && filaActual && codigoDuplicadoEnGrilla(key, filaActual.codigo)) {
            const clave = filaActual.codigo.trim().toLowerCase();
            setFilas((previas) => previas.map((fila) =>
                fila.codigo.trim().toLowerCase() === clave ? { ...fila, validada: true } : fila
            ));
        }

        const dentroMismaFila = Boolean(
            evento.relatedTarget && evento.currentTarget.closest('tr')?.contains(evento.relatedTarget)
        );
        if (!dentroMismaFila) marcarValidada(key);
    };

    const manejarCambio = (evento, key, campo) => {
        const valor = CAMPOS_NUMERICOS.includes(campo)
            ? normalizarNumero(evento.target.value)
            : evento.target.value;
        setResumen(null);
        actualizarCelda(key, campo, valor);
    };

    const manejarPegado = (evento, filaIndice, columnaIndice) => {
        const texto = evento.clipboardData?.getData('text') ?? '';
        if (!texto.includes('\n') && !texto.includes('\t')) return;

        evento.preventDefault();

        const lineas = texto.replace(/\r/g, '').split('\n');
        if (lineas.length && lineas[lineas.length - 1] === '') lineas.pop();
        if (lineas.length === 0) return;

        setResumen(null);
        setError('');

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

                    const campo = COLUMNAS[columna].campo;
                    const valor = CAMPOS_NUMERICOS.includes(campo)
                        ? normalizarNumero(celda)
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

    const manejarEnter = (evento, indice, campo) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();

        if (campo === 'peso_kg' && filas[indice]) {
            marcarValidada(filas[indice].key);
        }

        if (indice < filas.length - 1) {
            enfocar(filas[indice + 1].key, campo);
            return;
        }
        if (filas.length >= MAX_ROWS) return;

        const nueva = nuevaFila();
        setFilas((previas) => [...previas, nueva]);
        enfocar(nueva.key, campo);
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

    const handleGuardar = async () => {
        if (!proveedorId) {
            setError('Selecciona un proveedor.');
            return;
        }
        if (validas.length === 0) {
            setError('No hay filas válidas para guardar.');
            return;
        }

        const filasMarcadas = filas.map((fila) =>
            esFilaVacia(fila) ? fila : { ...fila, validada: true }
        );
        setFilas(filasMarcadas);

        setLoading(true);
        setError('');
        setResumen(null);
        setAviso('');

        const validasMarcadas = filasMarcadas.filter(
            (fila) => !esFilaVacia(fila) && !erroresCliente[fila.key]
        );
        const enviadas = validasMarcadas.map((fila) => ({ key: fila.key }));
        const indicePorKey = new Map(enviadas.map((enviada, indice) => [enviada.key, indice]));

        const items = validasMarcadas.map((fila) => ({
            codigo: fila.codigo.trim(),
            descripcion: fila.descripcion.trim(),
            alto_cm: numeroPositivo(fila.alto_cm),
            largo_cm: numeroPositivo(fila.largo_cm),
            ancho_cm: numeroPositivo(fila.ancho_cm),
            peso_kg: numeroPositivo(fila.peso_kg),
        }));

        try {
            const respuesta = await api.post('/maestros/productos/bulk', {
                proveedor_id: parseInt(proveedorId, 10),
                items,
            });

            const creados = respuesta.data?.creados ?? 0;
            const rechazados = respuesta.data?.rechazados ?? [];

            const rechazoPorKey = new Map();
            for (const rechazo of rechazados) {
                const enviada = enviadas[rechazo.fila - 1];
                if (enviada) rechazoPorKey.set(enviada.key, rechazo.motivo || 'Rechazado');
            }

            const restantes = [];
            for (const fila of filasMarcadas) {
                if (!indicePorKey.has(fila.key)) {
                    restantes.push(fila);
                    continue;
                }
                if (rechazoPorKey.has(fila.key)) {
                    restantes.push({ ...fila, error: rechazoPorKey.get(fila.key), validada: true });
                }
            }

            const conDatos = restantes.some((fila) => !esFilaVacia(fila));
            if (conDatos) {
                while (restantes.length < MIN_ROWS) restantes.push(nuevaFila());
                setFilas(restantes);
            }

            setResumen({
                texto: `${creados} creados, ${rechazados.length} rechazados`,
                variant: rechazados.length > 0 ? 'danger' : 'success',
            });

            if (!conDatos) {
                navigate('/maestros/productos');
            }
        } catch (err) {
            setError(err.response?.data?.detail || 'Ocurrió un error al guardar los productos.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <PageHeader
                icon={ListPlus}
                title="Carga masiva de productos"
                description="Pega varios productos desde una planilla y regístralos de una sola vez."
                actions={
                    <Button onClick={irAlCatalogo} disabled={loading}>
                        <ArrowLeft className="w-4 h-4" />
                        Volver al catálogo
                    </Button>
                }
            />

            {error && <Alert>{error}</Alert>}
            {aviso && <p className="text-sm text-danger">{aviso}</p>}

            <Section title="Proveedor">
                <Field label="Proveedor" required>
                    <Select
                        value={proveedorId}
                        onChange={(e) => setProveedorId(e.target.value)}
                        required
                    >
                        <option value="">Seleccione un proveedor...</option>
                        {proveedores.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.razon_social_nombre} ({p.ruc_ci})
                            </option>
                        ))}
                    </Select>
                </Field>
            </Section>

            <Section title="Productos">
                <div className="border border-border rounded-card overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-table-head-bg border-b-2 border-border-control">
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-32">Código</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border min-w-48">Descripción</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-24">Alto (cm)</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-24">Largo (cm)</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-24">Ancho (cm)</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-24">Peso (kg)</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border w-28">Volumen (m³)</th>
                                    <th className="px-2 py-2.5 text-center text-sm font-semibold text-app-text border-r border-border min-w-56">Observación</th>
                                    <th className="px-1 py-2.5 text-center text-sm font-semibold text-app-text w-12" aria-label="Acciones" />
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((fila, indice) => {
                                    const mensaje = fila.error || (fila.validada ? erroresCliente[fila.key] : '') || '';
                                    return (
                                        <tr
                                            key={fila.key}
                                            className={`border-b border-border last:border-0 transition-colors ${mensaje ? 'bg-danger-light' : 'hover:bg-surface-hover'}`}
                                        >
                                            <td className="p-0 border-r border-border">
                                                <input
                                                    ref={registrarRef(fila.key, 'codigo')}
                                                    type="text"
                                                    value={fila.codigo}
                                                    onChange={(e) => manejarCambio(e, fila.key, 'codigo')}
                                                    onKeyDown={(e) => manejarEnter(e, indice, 'codigo')}
                                                    onBlur={(e) => manejarBlur(e, fila.key, 'codigo')}
                                                    onPaste={(e) => manejarPegado(e, indice, 0)}
                                                    autoComplete="off"
                                                    spellCheck={false}
                                                    className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} font-mono`}
                                                />
                                            </td>
                                            <td className="p-0 border-r border-border">
                                                <input
                                                    ref={registrarRef(fila.key, 'descripcion')}
                                                    type="text"
                                                    value={fila.descripcion}
                                                    onChange={(e) => manejarCambio(e, fila.key, 'descripcion')}
                                                    onKeyDown={(e) => manejarEnter(e, indice, 'descripcion')}
                                                    onBlur={(e) => manejarBlur(e, fila.key, 'descripcion')}
                                                    onPaste={(e) => manejarPegado(e, indice, 1)}
                                                    autoComplete="off"
                                                    className={mensaje ? celdaEditableResaltadaClase : celdaEditableClase}
                                                />
                                            </td>
                                            {CAMPOS_NUMERICOS.map((campo, columna) => (
                                                <td key={campo} className="p-0 border-r border-border">
                                                    <input
                                                        ref={registrarRef(fila.key, campo)}
                                                        type="text"
                                                        inputMode="decimal"
                                                        value={fila[campo]}
                                                        onChange={(e) => manejarCambio(e, fila.key, campo)}
                                                        onKeyDown={(e) => manejarEnter(e, indice, campo)}
                                                        onBlur={(e) => manejarBlur(e, fila.key, campo)}
                                                        onPaste={(e) => manejarPegado(e, indice, columna + 2)}
                                                        autoComplete="off"
                                                        spellCheck={false}
                                                        className={`${mensaje ? celdaEditableResaltadaClase : celdaEditableClase} text-right tabular-nums`}
                                                    />
                                                </td>
                                            ))}
                                            <td className={`px-2 py-1.5 border-r border-border text-right tabular-nums text-muted ${mensaje ? '' : 'bg-surface-alt'}`}>
                                                {volumenFila(fila)}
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
                                                    title="Eliminar fila"
                                                    className="p-1 text-muted hover:text-danger transition-colors"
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
                    <Button onClick={agregarFilas} disabled={filas.length >= MAX_ROWS}>
                        <Plus className="w-4 h-4" />
                        Añadir filas
                    </Button>
                    <Input
                        type="number"
                        min="1"
                        max={MAX_ROWS}
                        value={cantidadAgregar}
                        onChange={(e) => setCantidadAgregar(e.target.value)}
                        className="w-20"
                    />
                    <span className="text-sm text-muted">filas vacías al final</span>
                </div>
            </Section>

            <div className="sticky bottom-0 z-10 -mx-6 px-6 py-3 bg-app-bg border-t border-border flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted">{filas.length} / {MAX_ROWS} filas</span>
                {resumen && (
                    <span className={`text-sm font-medium ${resumen.variant === 'danger' ? 'text-danger' : 'text-success'}`}>
                        {resumen.texto}
                    </span>
                )}
                <div className="ml-auto flex items-center gap-2">
                    <Button onClick={irAlCatalogo} disabled={loading}>Cancelar</Button>
                    <Button
                        variant="primary"
                        onClick={handleGuardar}
                        disabled={loading || !proveedorId || validas.length === 0}
                    >
                        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        {loading ? 'Guardando...' : 'Guardar'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
