import { forwardRef, useCallback, useMemo } from 'react';
import { Badge } from '../ui/Badge';
import ItemsGrid from '../ui/ItemsGrid';
import { aNumero, cantidadValida, normalizarCodigo } from '../ui/itemsGridUtils';
import api from '../../api/axios';

const formatearLista = (valores) => {
    const lista = valores.slice(0, 10).join(', ');
    return valores.length > 10 ? `${lista}…` : lista;
};

const EgresoItemsTable = forwardRef(function EgresoItemsTable({
    consignatarioId,
    proveedorId,
    setDetalles,
    onValidChange,
    initialDetalles = [],
    resetKey = 'nuevo',
    stockReservado = {},
}, ref) {
    const resolverCodigos = useCallback(async (codigos) => {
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

        const res = await api.post('/maestros/productos/resolver', {
            codigos: unicos,
            incluir_stock: true,
            proveedor_id: proveedorId ? Number(proveedorId) : undefined,
        });
        const mapa = new Map();
        for (const item of res.data || []) {
            mapa.set(normalizarCodigo(item.codigo), item);
        }
        return mapa;
    }, [proveedorId]);

    const aplicarResultado = useCallback((fila, item) => {
        if (!item || !item.encontrado) {
            return {
                ...fila,
                producto: null,
                estado: 'invalido',
                error: item?.ambiguo
                    ? 'Código pertenece a varios proveedores'
                    : 'Código no encontrado',
            };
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
                stock_disponible: aNumero(item.stock_disponible),
            },
            estado: 'ok',
            error: '',
        };
    }, [proveedorId]);

    const evaluarStock = useCallback((fila, filas) => {
        if (!fila.producto) return { disponible: 0, solicitado: 0 };
        const productoId = fila.producto.id;
        const disponible =
            aNumero(fila.producto.stock_disponible) + aNumero(stockReservado?.[productoId]);
        const solicitado = filas.reduce((acc, otra) => (
            otra.producto && String(otra.producto.id) === String(productoId)
                ? acc + aNumero(otra.cantidad)
                : acc
        ), 0);
        return { disponible, solicitado };
    }, [stockReservado]);

    const errorFila = useCallback((fila, filas) => {
        if (fila.estado === 'invalido') return fila.error || 'Código no encontrado';
        if (fila.estado !== 'ok' || !fila.producto) return '';
        if (!cantidadValida(fila.cantidad)) return 'Cantidad vacía o 0';

        const { disponible, solicitado } = evaluarStock(fila, filas);
        if (disponible <= 0) return 'Sin existencia';
        if (solicitado > disponible) return `Stock insuficiente (disponible: ${disponible})`;
        return '';
    }, [evaluarStock]);

    const generarAlertas = useCallback(({ filas, resumen }) => {
        const noExisten = [];
        const sinExistencia = [];
        const insuficientes = [];

        for (const fila of filas) {
            const codigo = (fila.codigo || '').trim();
            if (!codigo) continue;

            if (fila.estado === 'invalido') {
                noExisten.push(codigo);
                continue;
            }
            if (fila.estado !== 'ok' || !fila.producto) continue;
            if (!cantidadValida(fila.cantidad)) continue;

            const { disponible, solicitado } = evaluarStock(fila, filas);
            if (disponible <= 0) sinExistencia.push(codigo);
            else if (solicitado > disponible) insuficientes.push(`${codigo} (disponible: ${disponible})`);
        }

        const mensajes = [];
        if (noExisten.length > 0) {
            mensajes.push(
                `${noExisten.length} ${noExisten.length === 1 ? 'código no existe' : 'códigos no existen'}: ${formatearLista(noExisten)}`
            );
        }
        if (sinExistencia.length > 0) {
            mensajes.push(`${sinExistencia.length} sin existencia: ${formatearLista(sinExistencia)}`);
        }
        if (insuficientes.length > 0) {
            mensajes.push(`${insuficientes.length} con stock insuficiente: ${formatearLista(insuficientes)}`);
        }
        if (resumen.cantidadErronea.length > 0) {
            mensajes.push(
                `${resumen.cantidadErronea.length} ${resumen.cantidadErronea.length === 1 ? 'fila tiene' : 'filas tienen'} cantidad vacía o 0`
            );
        }

        return mensajes;
    }, [evaluarStock]);

    const initialRows = useMemo(() => (initialDetalles || []).map((detalle) => ({
        codigo: detalle.codigo || '',
        cantidad: detalle.cantidad ?? '',
        producto: detalle.producto_id
            ? {
                id: detalle.producto_id,
                codigo: detalle.codigo,
                descripcion: detalle.descripcion,
                volumen_m3: Number(detalle.volumen_m3) || 0,
                peso_kg: Number(detalle.peso_kg) || 0,
                proveedor_id: detalle.proveedor_id,
                stock_disponible: detalle.stock_disponible ?? null,
            }
            : null,
    })), [initialDetalles]);

    const filaParaTotales = useCallback(
        (fila) => fila.estado === 'ok' && Boolean(fila.producto) && cantidadValida(fila.cantidad),
        []
    );

    return (
        <ItemsGrid
            ref={ref}
            enabled={Boolean(consignatarioId && proveedorId)}
            disabledMessage={
                <>
                    Selecciona un <strong>proveedor</strong> y un <strong>consignatario</strong> en los datos generales para habilitar la carga de productos.
                </>
            }
            resetKey={resetKey}
            title="2. Detalle de ítems a despachar"
            aside={<Badge variant="info">Salida de depósito</Badge>}
            resolverCodigos={resolverCodigos}
            aplicarResultado={aplicarResultado}
            errorFila={errorFila}
            generarAlertas={generarAlertas}
            filaParaTotales={filaParaTotales}
            initialRows={initialRows}
            requiereStock
            onDetallesChange={setDetalles}
            onValidChange={onValidChange}
        />
    );
});

export default EgresoItemsTable;
