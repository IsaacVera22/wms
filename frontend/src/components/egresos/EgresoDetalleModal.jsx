import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DataTable } from '../ui/DataTable';
import { Badge } from '../ui/Badge';

const STATUS_CONFIG = {
    pendiente: { label: 'Pendiente', variant: 'danger' },
    procesado: { label: 'Procesado', variant: 'warning' },
    entregado: { label: 'Entregado', variant: 'success' },
};

const columns = [
    { key: 'codigo', header: 'Código', render: (d) => <span className="font-mono font-medium">{d.producto?.codigo || '-'}</span> },
    { key: 'descripcion', header: 'Descripción', render: (d) => d.producto?.descripcion || '-' },
    { key: 'cantidad', header: 'Cantidad', align: 'right', render: (d) => <span className="font-medium">{d.cantidad}</span> },
];

export function EgresoDetalleModal({ isOpen, onClose, pedido }) {
    if (!isOpen || !pedido) return null;
    const estado = STATUS_CONFIG[pedido.status] || { label: pedido.status, variant: 'neutral' };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Detalle pedido #${pedido.id}`}
            size="lg"
            footer={<Button onClick={onClose}>Cerrar</Button>}
        >
            <div className="space-y-4">
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    <div><span className="text-muted">Consignatario: </span><span className="font-medium">{pedido.consignatario?.razon_social_nombre || '-'}</span></div>
                    <div><span className="text-muted">Factura: </span><span className="font-mono">{pedido.nro_factura || '-'}</span></div>
                    <div><span className="text-muted">Remisión: </span><span className="font-mono">{pedido.nro_remision || '-'}</span></div>
                    <div className="flex items-center gap-2"><span className="text-muted">Estado: </span><Badge variant={estado.variant}>{estado.label}</Badge></div>
                </div>
                <DataTable flat columns={columns} rows={pedido.detalles || []} emptyText="El pedido no tiene ítems." />
            </div>
        </Modal>
    );
}
