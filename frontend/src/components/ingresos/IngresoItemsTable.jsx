import { useCallback } from 'react';
import { Badge } from '../ui/Badge';
import ItemsGrid from '../ui/ItemsGrid';
import { cantidadValida, normalizarCodigo } from '../ui/itemsGridUtils';
import api from '../../api/axios';

export default function IngresoItemsTable({ proveedorId, setDetalles, onValidChange }) {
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

        const res = await api.post('/maestros/productos/resolver', { codigos: unicos });
        const mapa = new Map();
        for (const item of res.data || []) {
            mapa.set(normalizarCodigo(item.codigo), item);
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

    const errorFila = useCallback((fila) => {
        if (fila.estado === 'invalido') return fila.error || 'Código no encontrado';
        if (fila.estado === 'ok' && !cantidadValida(fila.cantidad)) return 'Cantidad vacía o 0';
        if (fila.estado === 'pending') return 'Presiona Enter para validar';
        return '';
    }, []);

    const generarAlertas = useCallback(({ resumen }) => {
        const mensajes = [];

        const codigosInvalidos = resumen.invalidos.map((fila) => fila.codigo.trim());
        if (codigosInvalidos.length > 0) {
            const lista = codigosInvalidos.slice(0, 10).join(', ');
            const sufijo = codigosInvalidos.length > 10 ? '…' : '';
            mensajes.push(
                `${codigosInvalidos.length} ${codigosInvalidos.length === 1 ? 'código no válido' : 'códigos no válidos'}: ${lista}${sufijo}`
            );
        }
        if (resumen.cantidadErronea.length > 0) {
            mensajes.push(
                `${resumen.cantidadErronea.length} ${resumen.cantidadErronea.length === 1 ? 'fila tiene' : 'filas tienen'} cantidad vacía o 0`
            );
        }
        if (resumen.pendientes.length > 0) {
            mensajes.push(
                `${resumen.pendientes.length} ${resumen.pendientes.length === 1 ? 'código está' : 'códigos están'} sin validar (presiona Enter)`
            );
        }

        return mensajes;
    }, []);

    return (
        <ItemsGrid
            enabled={Boolean(proveedorId)}
            disabledMessage={
                <>
                    Selecciona un <strong>proveedor</strong> en los datos generales para habilitar la carga de productos.
                </>
            }
            resetKey={proveedorId}
            title="2. Detalle de ítems a ingresar"
            aside={<Badge variant="warning">Destino automático: cuarentena</Badge>}
            resolverCodigos={resolverCodigos}
            aplicarResultado={aplicarResultado}
            errorFila={errorFila}
            generarAlertas={generarAlertas}
            onDetallesChange={setDetalles}
            onValidChange={onValidChange}
        />
    );
}
