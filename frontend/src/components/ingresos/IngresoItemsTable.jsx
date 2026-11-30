import { useState } from 'react';
import { Plus, Trash2, Search } from 'lucide-react';
import { Section } from '../ui/Section';
import { Field, Input } from '../ui/Field';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { DataTable } from '../ui/DataTable';
import BuscadorProductoModal from '../ui/BuscadorProductoModal';

export default function IngresoItemsTable({ productos, proveedorId, detalles, setDetalles }) {
    const [nuevoItem, setNuevoItem] = useState({ codigo: '', cantidad: 1, lote: '' });
    const [isModalOpen, setIsModalOpen] = useState(false);

    const sinProveedor = !proveedorId;

    const handleSelectProducto = (producto) => {
        setNuevoItem(prev => ({ ...prev, codigo: producto.codigo }));
        setIsModalOpen(false);
    };

    const handleKeyDown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (sinProveedor) return;

        const productoEncontrado = productos.find(
            p => p.codigo.toLowerCase() === nuevoItem.codigo.trim().toLowerCase()
        );
        if (productoEncontrado) {
            setNuevoItem(prev => ({ ...prev, codigo: productoEncontrado.codigo }));
        } else {
            setIsModalOpen(true);
        }
    };

    const handleAgregar = (e) => {
        e?.preventDefault();

        if (sinProveedor) {
            alert('Primero selecciona un proveedor en los datos generales.');
            return;
        }

        const productoInfo = productos.find(p => p.codigo === nuevoItem.codigo);

        if (!productoInfo) {
            alert('Debes seleccionar un producto válido primero.');
            return;
        }
        if (Number(nuevoItem.cantidad) <= 0) {
            alert('La cantidad debe ser mayor a 0.');
            return;
        }

        const volUnitario = Number(productoInfo.volumen_m3);
        const pesoUnitario = Number(productoInfo.peso_kg) || 0;

        const nuevoDetalle = {
            producto_id: productoInfo.id,
            codigo: productoInfo.codigo,
            descripcion: productoInfo.descripcion,
            cantidad: Number(nuevoItem.cantidad),
            lote: nuevoItem.lote.trim() || null,
            volumen_total_m3: parseFloat((volUnitario * nuevoItem.cantidad).toFixed(6)),
            peso_total_kg: parseFloat((pesoUnitario * nuevoItem.cantidad).toFixed(2)),
        };

        setDetalles([...detalles, nuevoDetalle]);
        setNuevoItem({ codigo: '', cantidad: 1, lote: '' });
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
        { key: 'lote', header: 'Lote', align: 'center', render: (d) => <span className="font-mono">{d.lote || '-'}</span> },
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
                    className="p-1 text-muted hover:text-danger transition-colors"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            ),
        },
    ];

    return (
        <Section title="2. Detalle de ítems a ingresar" aside={<Badge variant="warning">Destino automático: cuarentena</Badge>}>
            {sinProveedor && (
                <div className="p-3 mb-2 text-sm rounded-control bg-surface-alt border border-border text-muted">
                    Selecciona un <strong>proveedor</strong> en los datos generales para habilitar la carga de productos.
                </div>
            )}

            <div className={`grid grid-cols-1 md:grid-cols-12 gap-3 p-3 bg-surface-alt rounded-control ${sinProveedor ? 'opacity-50 pointer-events-none select-none' : ''}`}>
                <Field label="Producto (Código)" className="md:col-span-5">
                    <div className="flex gap-2">
                        <Input
                            placeholder="Escribe el código y presiona Enter"
                            value={nuevoItem.codigo}
                            onChange={(e) => setNuevoItem({ ...nuevoItem, codigo: e.target.value })}
                            onKeyDown={handleKeyDown}
                            className="flex-1"
                        />
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            className="px-3 py-2 bg-white border border-border rounded-control hover:bg-surface-alt transition-colors text-muted hover:text-primary"
                        >
                            <Search className="w-4 h-4" />
                        </button>
                    </div>
                </Field>

                <Field label="Lote (opcional)" className="md:col-span-2">
                    <Input
                        placeholder="Ej: LOTE-A1"
                        value={nuevoItem.lote}
                        onChange={(e) => setNuevoItem({ ...nuevoItem, lote: e.target.value })}
                    />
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
                emptyText="No hay productos agregados al ingreso."
                footer={
                    detalles.length > 0 && (
                        <tr>
                            <td colSpan={3} className="px-4 py-3 text-right">Totales</td>
                            <td className="px-4 py-3 text-right">{granTotalCant}</td>
                            <td className="px-4 py-3 text-right">{granTotalM3} m³</td>
                            <td className="px-4 py-3 text-right">{granTotalKg} kg</td>
                            <td />
                        </tr>
                    )
                }
            />

            <BuscadorProductoModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                productos={productos}
                proveedorId={proveedorId}
                onSelect={handleSelectProducto}
            />
        </Section>
    );
}
