import { useState } from 'react';
import { Input } from './Field';
import { Button } from './Button';

export default function BuscadorStockModal({ isOpen, onClose, items, onSelect }) {
    const [busqueda, setBusqueda] = useState('');

    if (!isOpen) return null;

    const filtrados = items.filter(i => {
        const codigo = (i.producto?.codigo || '').toLowerCase();
        const desc = (i.producto?.descripcion || '').toLowerCase();
        const term = busqueda.toLowerCase();
        return codigo.includes(term) || desc.includes(term);
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-surface w-full max-w-2xl rounded-card shadow-xl border border-border flex flex-col max-h-[80vh]">
                <div className="flex justify-between items-center p-4 border-b border-border">
                    <h3 className="text-lg font-semibold text-primary">Buscar Existencia en Origen</h3>
                    <button onClick={onClose} className="text-muted hover:text-danger p-1">✕</button>
                </div>
                
                <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
                    <Input
                        placeholder="Buscar por código, descripción o lote..."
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
                                    <th className="px-4 py-2 font-semibold">Proveedor</th>
                                    <th className="px-4 py-2 font-semibold">Lote</th>
                                    <th className="px-4 py-2 font-semibold text-right">Stock</th>
                                    <th className="px-4 py-2"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filtrados.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-4 py-8 text-center text-muted">No se encontraron existencias.</td>
                                    </tr>
                                ) : (
                                    filtrados.map(item => (
                                        <tr key={item.id || `${item.producto_id}-${item.lote}`} className="hover:bg-surface-alt transition-colors group">
                                            <td className="px-4 py-2 font-mono font-normal">{item.producto?.codigo}</td>
                                            <td className="px-4 py-2">{item.producto?.descripcion}</td>
                                            <td className="px-4 py-2">{item.proveedor || item.producto?.proveedor?.razon_social_nombre || '-'}</td>
                                            <td className="px-4 py-2 font-mono">{item.lote || '-'}</td>
                                            <td className="px-4 py-2 text-right font-normal">{item.cantidad}</td>
                                            <td className="px-4 py-2 text-right">
                                                <Button 
                                                    type="button"
                                                    variant="ghost" 
                                                    className="text-sm py-1 px-2 h-auto"
                                                    onClick={() => { onSelect(item); onClose(); }}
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