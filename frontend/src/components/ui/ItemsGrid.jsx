import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from './Section';
import { Button } from './Button';
import { Alert } from './Alert';
import { Input } from './Field';
import { celdaEditableClase, celdaEditableResaltadaClase } from './gridStyles';
import { MAX_ITEMS_POR_DOCUMENTO, aNumero, cantidadValida, normalizarCodigo } from './itemsGridUtils';
import { formatVolume, formatWeight } from '../../utils/format';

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

const normalizarCantidadPegada = (valor, esColumnaUnica) => {
    const texto = (valor ?? '').trim();
    if (texto === '') return esColumnaUnica ? '' : '1';
    const numero = Number(texto.replace(',', '.'));
    if (Number.isFinite(numero)) return String(numero);
    return texto;
};

const ItemsGrid = forwardRef(function ItemsGrid({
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
}, ref) {
    const crearFilasIniciales = useCallback((rows) => {
        const resultado = (rows || []).map((row) => {
            const producto = row.producto ? { ...row.producto } : null;
            const codigo = String(row.codigo ?? producto?.codigo ?? '').trim();
            let estado = row.estado;
            if (!estado) {
                if (!codigo) estado = 'vacio';
                else if (!producto) estado = 'borrador';
                else if (requiereStock && producto.stock_disponible == null) estado = 'borrador';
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
    const [resumenPegado, setResumenPegado] = useState('');
    const [filaActiva, setFilaActiva] = useState(null);

    const inputsRef = useRef(new Map());
    const ultimaSolicitudRef = useRef(new Map());
    const resolucionPendienteRef = useRef(new Map());
    const filasRef = useRef(filas);
    const initialRowsRef = useRef(initialRows);
    const resetAnteriorRef = useRef(resetKey);
    const resolverCodigosRef = useRef(resolverCodigos);
    const aplicarResultadoRef = useRef(aplicarResultado);

    const sinAcceso = !enabled;
    const excedeMaximo = (initialRows?.length || 0) > maxRows;

    useEffect(() => { resolverCodigosRef.current = resolverCodigos; }, [resolverCodigos]);
    useEffect(() => { aplicarResultadoRef.current = aplicarResultado; }, [aplicarResultado]);
    useEffect(() => { initialRowsRef.current = initialRows; }, [initialRows]);

    const actualizarFilas = useCallback((actualizador) => {
        const previas = filasRef.current;
        const siguientes = typeof actualizador === 'function' ? actualizador(previas) : actualizador;
        filasRef.current = siguientes;
        setFilas(siguientes);
        return siguientes;
    }, []);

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

    const esCodigoActual = (key, codigo) => {
        const actual = filasRef.current.find((f) => f.key === key);
        return actual ? normalizarCodigo(actual.codigo) === normalizarCodigo(codigo) : false;
    };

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

    const resolverCodigosBatch = useCallback(async (codigos) => {
        const unicos = [];
        const vistos = new Set();
        for (const codigo of codigos) {
            const valor = (codigo || '').trim();
            if (!valor) continue;
            const clave = normalizarCodigo(valor);
            if (vistos.has(clave)) continue;
            vistos.add(clave);
            unicos.push(valor);
        }
        if (unicos.length === 0) return new Map();
        return resolverCodigosRef.current(unicos);
    }, []);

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
            const mapa = await resolverCodigosBatch(codigos);
            const aplicar = aplicarResultadoRef.current;
            actualizarFilas((previas) => previas.map((fila) => {
                const clave = normalizarCodigo(fila.codigo);
                if (!clave || !vistos.has(clave)) return fila;
                return aplicar(fila, mapa.get(clave));
            }));
        } catch {
            setAviso('No se pudieron validar los códigos iniciales.');
        } finally {
            setResolviendo(false);
        }
    }, [enabled, requiereStock, resolverCodigosBatch, actualizarFilas]);

    // Al cambiar de contexto (proveedor/consignatario) se reinicia la grilla.
    useEffect(() => {
        if (resetAnteriorRef.current === resetKey) return;
        resetAnteriorRef.current = resetKey;
        const filasBase = crearFilasIniciales(initialRowsRef.current);
        ultimaSolicitudRef.current.clear();
        resolucionPendienteRef.current.clear();
        actualizarFilas(filasBase);
        setAviso('');
        setResumenPegado('');
        resolverFilasIniciales(filasBase);
    }, [resetKey, crearFilasIniciales, resolverFilasIniciales, actualizarFilas]);

    // Resolver códigos precargados (por ejemplo al editar un egreso).
    useEffect(() => {
        resolverFilasIniciales(filasRef.current);
    }, [resolverFilasIniciales]);

    const resolverFila = useCallback(async (fila) => {
        const codigo = (fila.codigo || '').trim();
        if (!codigo || !enabled) return { estado: 'vacio', ignorado: true };

        const clave = normalizarCodigo(codigo);
        if (resolucionPendienteRef.current.get(fila.key) === clave) {
            return { estado: 'pending', ignorado: true };
        }
        resolucionPendienteRef.current.set(fila.key, clave);
        const solicitudId = (ultimaSolicitudRef.current.get(fila.key) || 0) + 1;
        ultimaSolicitudRef.current.set(fila.key, solicitudId);

        setResolviendo(true);
        try {
            const mapa = await resolverCodigosBatch([codigo]);
            const item = mapa.get(clave);
            const aplicar = aplicarResultadoRef.current;
            const aplicada = aplicar({ ...fila, codigo }, item);

            if (ultimaSolicitudRef.current.get(fila.key) !== solicitudId || !esCodigoActual(fila.key, codigo)) {
                return { estado: aplicada.estado, ignorado: true };
            }

            actualizarFilas((previas) => {
                const actualizada = previas.map((f) => {
                    if (f.key !== fila.key) return f;
                    if (normalizarCodigo(f.codigo) !== clave) return f;
                    return aplicar(f, item);
                });
                return fusionarDuplicados(actualizada);
            });
            return { estado: aplicada.estado, ignorado: false };
        } catch {
            if (ultimaSolicitudRef.current.get(fila.key) !== solicitudId || !esCodigoActual(fila.key, codigo)) {
                return { estado: 'invalido', ignorado: true };
            }
            actualizarFilas((previas) => previas.map((f) =>
                f.key === fila.key && normalizarCodigo(f.codigo) === clave
                    ? { ...f, producto: null, estado: 'invalido', error: 'Código no encontrado' }
                    : f
            ));
            return { estado: 'invalido', ignorado: false };
        } finally {
            if (resolucionPendienteRef.current.get(fila.key) === clave) {
                resolucionPendienteRef.current.delete(fila.key);
            }
            setResolviendo(false);
        }
    }, [enabled, resolverCodigosBatch, actualizarFilas]);

    const parsearPegado = (texto) => {
        const lineas = texto.replace(/\r/g, '').split('\n');
        if (lineas.length && lineas[lineas.length - 1] === '') lineas.pop();

        const items = [];
        for (const linea of lineas) {
            if (!linea.trim()) continue;
            const columnas = linea.split('\t');
            const codigo = (columnas[0] || '').trim();
            if (!codigo) continue;
            const cantidad = normalizarCantidadPegada(columnas[1], columnas.length === 1);
            items.push({ codigo, cantidad });
        }

        const combinados = [];
        const indicePorCodigo = new Map();
        for (const item of items) {
            const clave = normalizarCodigo(item.codigo);
            if (indicePorCodigo.has(clave)) {
                const indice = indicePorCodigo.get(clave);
                const actual = combinados[indice].cantidad;
                const total = aNumero(actual) + aNumero(item.cantidad);
                combinados[indice] = {
                    ...combinados[indice],
                    cantidad: total > 0 ? String(total) : (actual || item.cantidad),
                };
            } else {
                indicePorCodigo.set(clave, combinados.length);
                combinados.push({ ...item });
            }
        }
        return combinados;
    };

    const aplicarPegado = async (filaInicio, texto, campoOrigen = 'codigo') => {
        const items = parsearPegado(texto);
        if (items.length === 0) return;

        setAviso('');
        setResumenPegado('');
        setResolviendo(true);
        let mapa;
        try {
            mapa = await resolverCodigosBatch(items.map((item) => item.codigo));
        } catch {
            setAviso('No se pudieron resolver los códigos pegados.');
            setResolviendo(false);
            return;
        } finally {
            setResolviendo(false);
        }

        const aplicar = aplicarResultadoRef.current;
        let validas = 0;
        let conError = 0;
        let totalPegadas = 0;
        let seAlcanzoMaximo = false;

        actualizarFilas((previas) => {
            const nuevas = previas.map((fila) => ({ ...fila }));
            const vaciasDisponibles = [];
            for (let i = filaInicio; i < nuevas.length; i += 1) {
                if (!nuevas[i].codigo.trim()) vaciasDisponibles.push(i);
            }
            let punteroVacia = 0;

            for (const item of items) {
                const clave = normalizarCodigo(item.codigo);
                const itemResuelto = mapa.get(clave);

                const existente = nuevas.findIndex((fila) => normalizarCodigo(fila.codigo) === clave);
                if (existente >= 0) {
                    const destino = nuevas[existente];
                    const total = aNumero(destino.cantidad) + aNumero(item.cantidad);
                    const fusionada = {
                        ...destino,
                        cantidad: total > 0 ? String(total) : (destino.cantidad || item.cantidad),
                    };
                    const aplicada = aplicar(fusionada, itemResuelto);
                    nuevas[existente] = aplicada;
                    totalPegadas += 1;
                    if (aplicada.estado === 'ok' && cantidadValida(aplicada.cantidad) && !errorFila(aplicada, nuevas)) validas += 1;
                    else conError += 1;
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

                const aplicada = aplicar(
                    { ...nuevas[indiceDestino], codigo: item.codigo, cantidad: item.cantidad },
                    itemResuelto
                );
                nuevas[indiceDestino] = aplicada;
                totalPegadas += 1;
                if (aplicada.estado === 'ok' && cantidadValida(aplicada.cantidad) && !errorFila(aplicada, nuevas)) validas += 1;
                else conError += 1;
            }

            while (nuevas.length < minRows) nuevas.push(nuevaFila());

            if (seAlcanzoMaximo) {
                setAviso(`Se alcanzó el máximo de ${maxRows} filas; algunas filas pegadas no se agregaron.`);
            }

            const primerCodigo = items[0]?.codigo;
            if (primerCodigo) {
                const idx = nuevas.findIndex((f) => normalizarCodigo(f.codigo) === normalizarCodigo(primerCodigo));
                if (idx >= 0) enfocar(nuevas[idx].key, campoOrigen === 'cantidad' ? 'cantidad' : 'codigo');
            }

            return nuevas.slice(0, maxRows);
        });

        setResumenPegado(`${validas} de ${totalPegadas} filas válidas, ${conError} con error.`);
    };

    const manejarPegado = (evento, filaInicio, campo = 'codigo') => {
        if (sinAcceso) return;
        const texto = evento.clipboardData?.getData('text') ?? '';
        const esMulticelda = texto.includes('\n') || texto.includes('\t');
        const esCodigoSimple = campo === 'codigo' && !esMulticelda && texto.trim().length > 0;

        // Pegar una sola cantidad como celda simple: dejar comportamiento nativo.
        if (!esMulticelda && !esCodigoSimple) return;

        evento.preventDefault();
        if (esCodigoSimple) {
            const codigo = texto.trim();
            const fila = filasRef.current[filaInicio];
            if (!fila) return;
            setAviso('');
            setResumenPegado('');
            actualizarFilas((previas) => previas.map((f, i) => (
                i === filaInicio
                    ? { ...f, codigo, producto: null, estado: 'borrador', error: '' }
                    : f
            )));
            // Validar de inmediato tras actualizar el estado.
            setTimeout(() => {
                const actual = filasRef.current[filaInicio];
                if (actual && normalizarCodigo(actual.codigo) === normalizarCodigo(codigo)) {
                    resolverFila({ key: actual.key, codigo: actual.codigo });
                }
            }, 0);
            return;
        }
        aplicarPegado(filaInicio, texto, campo);
    };

    const manejarCodigoChange = (key, valor) => {
        setAviso('');
        setResumenPegado('');
        actualizarFilas((previas) => previas.map((fila) => {
            if (fila.key !== key) return fila;
            return {
                ...fila,
                codigo: valor,
                producto: null,
                estado: valor.trim() ? 'borrador' : 'vacio',
                error: '',
            };
        }));
    };

    const manejarCantidadChange = (key, valor) => {
        actualizarFilas((previas) => previas.map((fila) =>
            fila.key === key ? { ...fila, cantidad: valor } : fila
        ));
    };

    const manejarCodigoKeyDown = async (evento, fila) => {
        const esEnter = evento.key === 'Enter';
        const esTab = evento.key === 'Tab' && !evento.shiftKey;
        if (!esEnter && !esTab) return;

        const codigo = (evento.currentTarget.value || '').trim();
        if (!codigo) {
            if (!esEnter) return;
            evento.preventDefault();
            if (sinAcceso) return;
            const indice = filasRef.current.findIndex((f) => f.key === fila.key);
            if (indice >= 0 && indice < filasRef.current.length - 1) enfocar(filasRef.current[indice + 1].key, 'codigo');
            return;
        }

        if (esEnter) {
            evento.preventDefault();
            if (sinAcceso) return;
            const resultado = await resolverFila({ key: fila.key, codigo });
            if (resultado.estado === 'ok') enfocar(fila.key, 'cantidad');
            return;
        }

        // Tab: autocompleta la descripción y deja que el foco pase a la cantidad.
        if (sinAcceso) return;
        resolverFila({ key: fila.key, codigo });
    };

    const manejarCantidadEnter = (evento, fila, indice) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();

        const filasActuales = filasRef.current;
        if (indice < filasActuales.length - 1) {
            enfocar(filasActuales[indice + 1].key, 'codigo');
            return;
        }

        if (filasActuales.length >= maxRows) return;
        const nueva = nuevaFila();
        actualizarFilas((previas) => [...previas, nueva]);
        enfocar(nueva.key, 'codigo');
    };

    const focoSigueEnFila = (key) => {
        const entrada = inputsRef.current.get(key);
        const active = document.activeElement;
        return Boolean(entrada && (entrada.codigo === active || entrada.cantidad === active));
    };

    const manejarCodigoBlur = (evento, fila) => {
        if (sinAcceso) return;
        const codigo = (evento.currentTarget.value || '').trim();
        requestAnimationFrame(() => {
            if (!focoSigueEnFila(fila.key)) {
                setFilaActiva((actual) => (actual === fila.key ? null : actual));
            }
            if (!codigo) return;
            const actual = filasRef.current.find((f) => f.key === fila.key);
            if (!actual) return;
            if (actual.estado === 'ok' || actual.estado === 'invalido') return;
            if (normalizarCodigo(actual.codigo) !== normalizarCodigo(codigo)) return;
            resolverFila({ key: fila.key, codigo: actual.codigo });
        });
    };

    const manejarCantidadBlur = (_evento, fila) => {
        if (sinAcceso) return;
        requestAnimationFrame(() => {
            if (!focoSigueEnFila(fila.key)) {
                setFilaActiva((actual) => (actual === fila.key ? null : actual));
            }
            if (focoSigueEnFila(fila.key)) return;
            const actual = filasRef.current.find((f) => f.key === fila.key);
            if (!actual) return;
            const codigo = (actual.codigo || '').trim();
            if (!codigo) return;
            if (actual.estado === 'ok' || actual.estado === 'invalido') return;
            resolverFila({ key: fila.key, codigo: actual.codigo });
        });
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
        actualizarFilas((previas) => [...previas, ...filasVacias(agregar)]);
        setAviso(agregar < solicitadas ? `Solo se agregaron ${agregar} filas por el límite de ${maxRows}.` : '');
    };

    const eliminarFila = (key) => {
        ultimaSolicitudRef.current.delete(key);
        resolucionPendienteRef.current.delete(key);
        actualizarFilas((previas) => {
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
            } else if (fila.estado === 'pending') {
                pendientes.push(fila);
            }
            // 'borrador' (editando/sin validar) y 'vacio' no cuentan como pendientes.
        }

        return { validos, invalidos, cantidadErronea, pendientes, conError };
    }, [filas, errorFila]);

    const calcularDetalles = useCallback((filasFuente) => {
        // Recalcula resumen local para un conjunto de filas dado (usado en commit).
        const validos = [];
        const invalidos = [];
        const cantidadErronea = [];
        const pendientes = [];
        const conError = [];
        for (const fila of filasFuente) {
            const codigo = (fila.codigo || '').trim();
            if (!codigo) continue;
            if (fila.estado === 'ok') {
                if (!cantidadValida(fila.cantidad)) cantidadErronea.push(fila);
                else if (errorFila(fila, filasFuente)) conError.push(fila);
                else validos.push(fila);
            } else if (fila.estado === 'invalido') {
                invalidos.push(fila);
            } else if (fila.estado === 'pending' || fila.estado === 'borrador') {
                pendientes.push(fila);
            }
        }
        const detalles = validos.map((fila) => construirDetalle(fila, Number(fila.cantidad)));
        const filasConCodigo = validos.length + invalidos.length + cantidadErronea.length + pendientes.length + conError.length;
        const valido = Boolean(enabled) && !excedeMaximo && detalles.length > 0 && filasConCodigo === validos.length;
        return { detalles, valido, resumen: { validos, invalidos, cantidadErronea, pendientes, conError } };
    }, [construirDetalle, enabled, errorFila, excedeMaximo]);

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

    const commit = useCallback(async () => {
        if (!enabled || excedeMaximo) {
            return { detalles: [], valido: false };
        }

        // Validar automáticamente filas con código escrito que no estén validadas.
        const actuales = filasRef.current;
        const porValidar = actuales.filter((fila) => {
            const codigo = (fila.codigo || '').trim();
            if (!codigo) return false;
            if (fila.estado === 'ok' || fila.estado === 'invalido') return false;
            return true; // borrador / pending
        });

        let filasBase = actuales;
        if (porValidar.length > 0) {
            setResolviendo(true);
            try {
                const mapa = await resolverCodigosBatch(porValidar.map((f) => f.codigo));
                const aplicar = aplicarResultadoRef.current;
                filasBase = fusionarDuplicados(actuales.map((fila) => {
                    const codigo = (fila.codigo || '').trim();
                    if (!codigo) return fila;
                    if (fila.estado === 'ok' || fila.estado === 'invalido') return fila;
                    const clave = normalizarCodigo(codigo);
                    return aplicar({ ...fila, codigo }, mapa.get(clave));
                }));
                // Aplicar al estado para que la UI refleje el resultado.
                actualizarFilas(filasBase);
            } catch {
                // Marcar las pendientes como inválidas para mostrar feedback claro.
                filasBase = actuales.map((fila) => {
                    const codigo = (fila.codigo || '').trim();
                    if (!codigo) return fila;
                    if (fila.estado === 'ok' || fila.estado === 'invalido') return fila;
                    return { ...fila, producto: null, estado: 'invalido', error: 'Código no encontrado' };
                });
                actualizarFilas(filasBase);
            } finally {
                setResolviendo(false);
            }
        }

        const resultado = calcularDetalles(filasBase);
        // Sincronizar callbacks con el resultado final.
        onDetallesChange?.(resultado.detalles);
        onValidChange?.(resultado.valido);
        return { detalles: resultado.detalles, valido: resultado.valido };
    }, [enabled, excedeMaximo, resolverCodigosBatch, calcularDetalles, onDetallesChange, onValidChange, actualizarFilas]);

    useImperativeHandle(ref, () => ({ commit }), [commit]);

    const resumenParaAlertas = useMemo(() => (
        filaActiva
            ? {
                ...resumen,
                cantidadErronea: resumen.cantidadErronea.filter((fila) => fila.key !== filaActiva),
            }
            : resumen
    ), [resumen, filaActiva]);

    const mensajesAlerta = generarAlertas?.({ filas, resumen: resumenParaAlertas }) ?? [];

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
            {resumenPegado && <p className="text-sm text-muted">{resumenPegado}</p>}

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
                                const errorBase = errorFila(fila, filas);
                                const error =
                                    filaActiva === fila.key && fila.estado === 'ok' && !cantidadValida(fila.cantidad)
                                        ? ''
                                        : errorBase;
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
                                                onKeyDown={(e) => manejarCodigoKeyDown(e, fila)}
                                                onFocus={() => setFilaActiva(fila.key)}
                                                onBlur={(e) => manejarCodigoBlur(e, fila)}
                                                onPaste={(e) => manejarPegado(e, indice, 'codigo')}
                                                disabled={sinAcceso}
                                                autoComplete="off"
                                                spellCheck={false}
                                                placeholder=""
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
                                                onFocus={() => setFilaActiva(fila.key)}
                                                onBlur={(e) => manejarCantidadBlur(e, fila)}
                                                onPaste={(e) => manejarPegado(e, indice, 'cantidad')}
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
                                            {volumen === null ? '—' : formatVolume(volumen)}
                                        </td>
                                        <td className={`px-2 py-1.5 border-r border-border text-right tabular-nums ${resaltar ? '' : 'bg-surface-alt'}`}>
                                            {peso === null ? '—' : formatWeight(peso)}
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
                                <td className="px-2 py-2 text-right font-semibold tabular-nums border-r border-border">{formatVolume(totalVolumen)} m³</td>
                                <td className="px-2 py-2 text-right font-semibold tabular-nums border-r border-border">{formatWeight(totalPeso)} kg</td>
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
});

export default ItemsGrid;
