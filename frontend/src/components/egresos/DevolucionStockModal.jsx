import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Input, Select } from '../ui/Field';
import { obtenerMensajeError } from '../../utils/apiError';
import { formatVolume, formatWeight } from '../../utils/format';

const TOLERANCIA_M3 = 0.000001;
const TOLERANCIA_KG = 0.005;

let asignacionSeq = 0;

const nuevaAsignacion = (productoId, ubicacionId = '', cantidad = '') => ({
    key: `devolucion-${++asignacionSeq}`,
    producto_id: String(productoId),
    ubicacion_id: ubicacionId ? String(ubicacionId) : '',
    cantidad: cantidad === '' ? '' : String(cantidad),
});

const numeroSeguro = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
};

const construirAsignacionesIniciales = (conflicto) => {
    const iniciales = [];
    for (const item of conflicto?.items || []) {
        const origenes = item.origenes?.length
            ? item.origenes
            : [{ ubicacion_id: '', cantidad: item.cantidad }];
        for (const origen of origenes) {
            iniciales.push(nuevaAsignacion(item.producto_id, origen.ubicacion_id, origen.cantidad));
        }
    }
    return iniciales;
};

export function DevolucionStockModal({ isOpen, onClose, conflicto, onConfirmar }) {
    const [asignaciones, setAsignaciones] = useState(() => construirAsignacionesIniciales(conflicto));
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState(false);

    if (!isOpen || !conflicto) return null;

    const items = conflicto.items || [];
    const ubicaciones = conflicto.ubicaciones || [];

    const itemPorProducto = new Map(items.map((item) => [String(item.producto_id), item]));
    const ubicacionPorId = new Map(ubicaciones.map((ub) => [String(ub.id), ub]));

    const totalAsignadoPorProducto = new Map();
    const consumoPorUbicacion = new Map();
    const errores = [];

    const agregarError = (mensaje) => {
        if (mensaje && !errores.includes(mensaje)) errores.push(mensaje);
    };

    for (const asignacion of asignaciones) {
        const item = itemPorProducto.get(String(asignacion.producto_id));
        if (!item) continue;

        const cantidad = Number(asignacion.cantidad);
        if (!asignacion.ubicacion_id) {
            agregarError(`Selecciona una ubicación destino para ${item.codigo}.`);
        }
        if (!Number.isFinite(cantidad) || !Number.isInteger(cantidad) || cantidad <= 0) {
            agregarError(`La cantidad de ${item.codigo} debe ser un entero mayor que 0.`);
        }

        const cantidadValida = Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
        totalAsignadoPorProducto.set(
            String(asignacion.producto_id),
            (totalAsignadoPorProducto.get(String(asignacion.producto_id)) || 0) + cantidadValida
        );

        const ubicacion = ubicacionPorId.get(String(asignacion.ubicacion_id));
        if (ubicacion && cantidadValida > 0) {
            const cantidadItem = numeroSeguro(item.cantidad);
            const volumenUnitario = cantidadItem > 0 ? numeroSeguro(item.volumen_total_m3) / cantidadItem : 0;
            const pesoUnitario = cantidadItem > 0 ? numeroSeguro(item.peso_total_kg) / cantidadItem : 0;
            const actual = consumoPorUbicacion.get(String(ubicacion.id)) || { m3: 0, kg: 0 };
            actual.m3 += volumenUnitario * cantidadValida;
            actual.kg += pesoUnitario * cantidadValida;
            consumoPorUbicacion.set(String(ubicacion.id), actual);
        }
    }

    for (const item of items) {
        const asignado = totalAsignadoPorProducto.get(String(item.producto_id)) || 0;
        if (asignado !== numeroSeguro(item.cantidad)) {
            agregarError(
                `${item.codigo}: debes asignar exactamente ${item.cantidad} unidades (asignadas: ${asignado}).`
            );
        }
    }

    for (const [ubicacionId, consumo] of consumoPorUbicacion.entries()) {
        const ubicacion = ubicacionPorId.get(ubicacionId);
        if (!ubicacion) continue;
        const disponibleM3 = numeroSeguro(ubicacion.disponible_m3);
        const disponibleKg = numeroSeguro(ubicacion.disponible_kg);

        if (consumo.m3 > disponibleM3 + TOLERANCIA_M3) {
            agregarError(
                `Capacidad insuficiente en ${ubicacion.codigo_ubicacion}. Volumen: se requieren ${formatVolume(consumo.m3)} m³ y hay disponibles ${formatVolume(disponibleM3)} m³.`
            );
        }
        if (consumo.kg > disponibleKg + TOLERANCIA_KG) {
            agregarError(
                `Capacidad insuficiente en ${ubicacion.codigo_ubicacion}. Peso: se requieren ${formatWeight(consumo.kg)} kg y hay disponibles ${formatWeight(disponibleKg)} kg.`
            );
        }
    }

    const actualizarAsignacion = (key, campo, valor) => {
        setError('');
        setAsignaciones((previas) => previas.map((asignacion) => (
            asignacion.key === key ? { ...asignacion, [campo]: valor } : asignacion
        )));
    };

    const agregarAsignacion = (productoId) => {
        setError('');
        setAsignaciones((previas) => [...previas, nuevaAsignacion(productoId)]);
    };

    const eliminarAsignacion = (key) => {
        setError('');
        setAsignaciones((previas) => previas.filter((asignacion) => asignacion.key !== key));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (errores.length > 0) return;

        setGuardando(true);
        setError('');
        try {
            const payload = asignaciones.map((asignacion) => ({
                producto_id: Number(asignacion.producto_id),
                ubicacion_id: Number(asignacion.ubicacion_id),
                cantidad: Number(asignacion.cantidad),
            }));
            await onConfirmar(payload);
            onClose();
        } catch (err) {
            setError(obtenerMensajeError(err, 'No se pudo confirmar la devolución.'));
        } finally {
            setGuardando(false);
        }
    };

    const opcionesUbicacion = ubicaciones.map((ubicacion) => (
        <option key={ubicacion.id} value={ubicacion.id}>
            {ubicacion.codigo_ubicacion}
            {ubicacion.es_cuarentena ? ' (Cuarentena)' : ''}
            {' '}— libre {formatVolume(numeroSeguro(ubicacion.disponible_m3))} m³ / {formatWeight(numeroSeguro(ubicacion.disponible_kg))} kg
        </option>
    ));

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Elegir destinos para la devolución"
            size="lg"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose} disabled={guardando}>Cancelar</Button>
                    <Button type="submit" form="devolucion-form" variant="primary" disabled={guardando || errores.length > 0}>
                        {guardando ? 'Guardando...' : 'Confirmar devolución'}
                    </Button>
                </>
            }
        >
            <form id="devolucion-form" onSubmit={handleSubmit} className="space-y-4">
                {conflicto.mensaje && <Alert>{conflicto.mensaje}</Alert>}

                <p className="text-sm text-muted">
                    Las ubicaciones originales no tienen capacidad suficiente. Elige una o varias ubicaciones destino
                    (puedes usar Cuarentena y repartir la cantidad). La capacidad mostrada ya descuenta la reserva pendiente liberada.
                </p>

                {error && <Alert>{error}</Alert>}
                {errores.length > 0 && (
                    <Alert>
                        <span className="whitespace-pre-line">{errores.join('\n')}</span>
                    </Alert>
                )}

                {items.map((item) => {
                    const filasProducto = asignaciones.filter(
                        (asignacion) => String(asignacion.producto_id) === String(item.producto_id)
                    );
                    const asignado = totalAsignadoPorProducto.get(String(item.producto_id)) || 0;
                    const completo = asignado === numeroSeguro(item.cantidad);

                    return (
                        <div key={item.producto_id} className="border border-border rounded-control overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-surface-alt">
                                <div>
                                    <div className="font-mono text-sm font-medium">{item.codigo}</div>
                                    <div className="text-xs text-muted">{item.descripcion}</div>
                                </div>
                                <div className={`text-sm font-medium ${completo ? 'text-success' : 'text-danger'}`}>
                                    Asignado {asignado} / Requerido {item.cantidad}
                                </div>
                            </div>

                            <div className="p-3 space-y-2">
                                {filasProducto.map((asignacion) => (
                                    <div key={asignacion.key} className="grid grid-cols-1 sm:grid-cols-[1fr_7rem_2rem] gap-2 items-start">
                                        <Select
                                            value={asignacion.ubicacion_id}
                                            onChange={(e) => actualizarAsignacion(asignacion.key, 'ubicacion_id', e.target.value)}
                                            invalid={!asignacion.ubicacion_id}
                                            aria-label={`Ubicación destino para ${item.codigo}`}
                                        >
                                            <option value="">Seleccione ubicación destino...</option>
                                            {opcionesUbicacion}
                                        </Select>
                                        <Input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={asignacion.cantidad}
                                            onChange={(e) => actualizarAsignacion(asignacion.key, 'cantidad', e.target.value)}
                                            invalid={!Number.isInteger(Number(asignacion.cantidad)) || Number(asignacion.cantidad) <= 0}
                                            aria-label={`Cantidad a devolver de ${item.codigo}`}
                                            className="text-right"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => eliminarAsignacion(asignacion.key)}
                                            title="Quitar destino"
                                            aria-label="Quitar destino"
                                            className="p-2 text-muted hover:text-danger rounded-control transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}

                                <Button type="button" size="sm" onClick={() => agregarAsignacion(item.producto_id)}>
                                    <Plus className="w-4 h-4" />
                                    Agregar destino
                                </Button>
                            </div>
                        </div>
                    );
                })}

                {items.length === 0 && (
                    <p className="text-sm text-muted">No hay productos pendientes por devolver.</p>
                )}
            </form>
        </Modal>
    );
}
