import { useState } from 'react';
import { Input } from './Field';
import { Button } from './Button';

export default function BuscadorProductoModal({ isOpen, onClose, productos, proveedorId, onSelect }) {
    const [busqueda, setBusqueda] = useState('');

    if (!isOpen) return null;

    // 🔹 Si llega proveedorId (Ingresos), filtramos por proveedor; si no (Egresos), mostramos todos.
    const base = proveedorId
        ? productos.filter(p => String(p.proveedor_id ?? p.proveedor?.id) === String(proveedorId))
        : productos;

    const filtrados = base.filter(p =>
        (p.codigo || '').toLowerCase().includes(busqueda.toLowerCase()) ||
        (p.descripcion || '').toLowerCase().includes(busqueda.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-surface w-full max-w-2xl rounded-card shadow-xl border border-border flex flex-col max-h-[80vh]">
                <div className="flex justify-between items-center p-4 border-b border-border">
                    <h3 className="text-lg font-semibold text-primary">
                        Buscar Producto {proveedorId ? '(del proveedor)' : ''}
                    </h3>
                    <button onClick={onClose} className="text-muted hover:text-danger p-1">✕</button>
                </div>

                <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
                    <Input
                        placeholder="Buscar por código o descripción..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        autoFocus
                    />

                    <div className="border border-border rounded-control overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-surface-alt border-b border-border sticky top-0">
                                <tr>
                                    <th className="px-4 py-2 font-semibold">Código</th>
                                    <th className="px-4 py-2 font-semibold">Descripción</th>
                                    {!proveedorId && <th className="px-4 py-2 font-semibold">Proveedor</th>}
                                    <th className="px-4 py-2"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filtrados.length === 0 ? (
                                    <tr>
                                        <td colSpan={proveedorId ? 3 : 4} className="px-4 py-8 text-center text-muted">
                                            {proveedorId
                                                ? 'Este proveedor no tiene productos cargados.'
                                                : 'No se encontraron productos.'}
                                        </td>
                                    </tr>
                                ) : (
                                    filtrados.map(p => (
                                        <tr key={p.id} className="hover:bg-surface-alt transition-colors group">
                                            <td className="px-4 py-2 font-mono font-normal">{p.codigo}</td>
                                            <td className="px-4 py-2">{p.descripcion}</td>
                                            {!proveedorId && (
                                                <td className="px-4 py-2 text-muted truncate max-w-[150px]">
                                                    {p.proveedor?.razon_social_nombre || '-'}
                                                </td>
                                            )}
                                            <td className="px-4 py-2 text-right">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    className="text-sm py-1 px-2 h-auto"
                                                    onClick={() => { onSelect(p); onClose(); }}
                                                >
                                                    Seleccionar
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}