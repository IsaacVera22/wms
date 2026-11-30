import { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DataTable } from '../ui/DataTable';
import { Input } from '../ui/Field';

export function ValidarPreparacionModal({ isOpen, onClose, pedido, onConfirmar }) {
    const [detalles, setDetalles] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (pedido?.detalles) {
            setDetalles(pedido.detalles.map(d => ({
                id: d.id,
                codigo: d.producto?.codigo || 'SKU',
                descripcion: d.producto?.descripcion || '',
                cantidadSolicitada: d.cantidad,
                cantidadPreparada: d.cantidad
            })));
        }
    }, [pedido]);

    if (!isOpen || !pedido) return null;

    const handleCantidadChange = (index, valor) => {
        const copy = [...detalles];
        copy[index].cantidadPreparada = Math.max(0, parseInt(valor) || 0);
        setDetalles(copy);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const payload = detalles.map(d => ({
                id: d.id,
                cantidad: d.cantidadPreparada
            }));
            await onConfirmar(pedido.id, payload);
            onClose();
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { key: 'codigo', header: 'Código', render: (d) => <span className="font-mono font-medium">{d.codigo}</span> },
        { key: 'descripcion', header: 'Descripción' },
        { key: 'cantidadSolicitada', header: 'Cant. solicitada', align: 'center', render: (d) => <span className="font-medium">{d.cantidadSolicitada}</span> },
        {
            key: 'cantidadPreparada',
            header: 'Cant. preparada',
            align: 'center',
            // idx = posición de la fila; DataTable lo entrega como segundo argumento
            render: (d, idx) => (
                <Input
                    type="number"
                    min="0"
                    value={d.cantidadPreparada}
                    onChange={(e) => handleCantidadChange(idx, e.target.value)}
                    // max-w-20 (y no w-20) para no chocar con el w-full que ya trae Input
                    className="max-w-20 text-center"
                />
            ),
        },
    ];

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`Validar cantidades preparadas (pedido #${pedido.id})`}
            size="lg"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="validar-form" variant="primary" disabled={loading}>
                        <CheckCircle2 className="w-4 h-4" />
                        {loading ? 'Guardando...' : 'Confirmar y marcar procesado'}
                    </Button>
                </>
            }
        >
            <form id="validar-form" onSubmit={handleSubmit} className="space-y-4">
                <p className="text-sm text-muted">
                    Verifique que los ítems recolectados coinciden con el pedido antes de procesarlo.
                </p>
                <DataTable flat columns={columns} rows={detalles} />
            </form>
        </Modal>
    );
}