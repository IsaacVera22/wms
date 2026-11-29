import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '../ui/Section';
import { Field, Input, Select } from '../ui/Field';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { DataTable } from '../ui/DataTable';
import CapacityMetric from '../ui/CapacityMetric';

export default function EgresoItemsTable({
    productos,
    detalles,
    setDetalles,
    vehiculoSeleccionado
}) {
    const [nuevoItem, setNuevoItem] = useState({ producto_id: '', cantidad: 1 });

    const productoInfo = productos.find(p => p.id === Number(nuevoItem.producto_id));

    const handleAgregar = (e) => {
        e?.preventDefault();

        if (!nuevoItem.producto_id || nuevoItem.cantidad <= 0) return;

        const volUnitario = Number(productoInfo.volumen_m3);
        const pesoUnitario = Number(productoInfo.peso_kg) || 0;

        const nuevoDetalle = {
            producto_id: Number(nuevoItem.producto_id),
            codigo: productoInfo.codigo,
            descripcion: productoInfo.descripcion,
            cantidad: Number(nuevoItem.cantidad),
            volumen_total_m3: parseFloat((volUnitario * nuevoItem.cantidad).toFixed(6)),
            peso_total_kg: parseFloat((pesoUnitario * nuevoItem.cantidad).toFixed(2))
        };

        setDetalles([...detalles, nuevoDetalle]);
        setNuevoItem({ producto_id: '', cantidad: 1 });
    };

    const handleEliminar = (index) => {
        setDetalles(detalles.filter((_, i) => i !== index));
    };

    const granTotalM3 = detalles.reduce((acc, curr) => acc + curr.volumen_total_m3, 0).toFixed(6);
    const granTotalKg = detalles.reduce((acc, curr) => acc + curr.peso_total_kg, 0).toFixed(2);
    const granTotalCant = detalles.reduce((acc, curr) => acc + curr.cantidad, 0);

    const columns = [
        { key: 'codigo', header: 'Código', render: (d) => <span className="font-mono font-medium">{d.codigo}</span> },
        { key: 'descripcion', header: 'Descripción' },
        { key: 'cantidad', header: 'Cant.', align: 'right', render: (d) => <span className="font-medium">{d.cantidad}</span> },
        { key: 'volumen', header: 'Volumen (m³)', align: 'right', render: (d) => Number(d.volumen_total_m3).toFixed(6) },
        { key: 'peso', header: 'Peso (kg)', align: 'right', render: (d) => Number(d.peso_total_kg).toFixed(2) },
        {
            key: 'accion',
            header: 'Acción',
            align: 'center',
            render: (_, i) => (
                <button
                    type="button"
                    onClick={() => handleEliminar(i)}
                    title="Quitar ítem"
                    aria-label="Quitar ítem"
                    className="p-1 text-muted hover:text-danger transition-colors"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            ),
        },
    ];

    return (
        <Section
            title="2. Detalle de ítems a despachar"
            aside={<Badge variant="info">Salida de depósito</Badge>}
        >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 bg-surface-alt rounded-control">
                <Field label="Producto" className="md:col-span-7">
                    <Select
                        value={nuevoItem.producto_id}
                        onChange={(e) => setNuevoItem({ ...nuevoItem, producto_id: e.target.value })}
                    >
                        <option value="">Seleccionar código / descripción</option>
                        {productos.map(p => (
                            <option key={p.id} value={p.id}>[{p.codigo}] {p.descripcion}{p.proveedor ? ` — ${p.proveedor.razon_social_nombre}` : ''}</option>
                        ))}
                    </Select>
                </Field>

                <Field label="Cantidad" className="md:col-span-2">
                    <Input
                        type="number"
                        min="1"
                        value={nuevoItem.cantidad}
                        onChange={(e) => setNuevoItem({ ...nuevoItem, cantidad: e.target.value })}
                    />
                </Field>

                <div className="md:col-span-3 flex items-end">
                    <Button onClick={handleAgregar} className="w-full">
                        <Plus className="w-4 h-4" />
                        Agregar ítem
                    </Button>
                </div>
            </div>

            <DataTable
                flat
                columns={columns}
                rows={detalles}
                emptyText="No hay productos agregados al pedido de egreso."
                footer={
                    detalles.length > 0 && (
                        <tr>
                            <td colSpan={2} className="px-4 py-3 text-right">Totales</td>
                            <td className="px-4 py-3 text-right">{granTotalCant}</td>
                            <td className="px-4 py-3 text-right">{granTotalM3} m³</td>
                            <td className="px-4 py-3 text-right">{granTotalKg} kg</td>
                            <td />
                        </tr>
                    )
                }
            />

            {/* Métrica de capacidad del vehículo */}
            {vehiculoSeleccionado && (
                <CapacityMetric
                    titulo="Capacidad del vehículo"
                    nombreContenedor={vehiculoSeleccionado.matricula}
                    capacidadPeso={vehiculoSeleccionado.capacidad_peso_kg}
                    capacidadVol={vehiculoSeleccionado.capacidad_volumen_m3}
                    ocupadoPeso={0}
                    ocupadoVol={0}
                    aMoverPeso={granTotalKg}
                    aMoverVol={granTotalM3}
                />
            )}
        </Section>
    );
}