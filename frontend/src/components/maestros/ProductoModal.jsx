import { useState } from "react";
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Field, Input, Select } from '../ui/Field';
import api from '../../api/axios';
import { obtenerMensajeError } from '../../utils/apiError';
import { formatVolume, formatWeight } from '../../utils/format';

const medidas = [
    { name: 'alto_cm', label: 'Alto (cm)', placeholder: '20' },
    { name: 'largo_cm', label: 'Largo (cm)', placeholder: '30' },
    { name: 'ancho_cm', label: 'Ancho (cm)', placeholder: '15' },
    { name: 'peso_kg', label: 'Peso (kg)', placeholder: '12.50' },
];

export function ProductoModal({ isOpen, onClose, onSave, productoEditar = null, proveedores = [] }) {
    const [formData, setFormData] = useState(() => (
        productoEditar
            ? {
                proveedor_id: productoEditar.proveedor_id || '',
                codigo: productoEditar.codigo || '',
                descripcion: productoEditar.descripcion || '',
                alto_cm: productoEditar.alto_cm || '',
                largo_cm: productoEditar.largo_cm || '',
                ancho_cm: productoEditar.ancho_cm || '',
                peso_kg: productoEditar.peso_kg || '',
            }
            : {
                proveedor_id: '',
                codigo: '',
                descripcion: '',
                alto_cm: '',
                largo_cm: '',
                ancho_cm: '',
                peso_kg: '',
            }
    ));

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ubicacionesAfectadas, setUbicacionesAfectadas] = useState([]);

    if (!isOpen) return null;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const altoCm = parseFloat(formData.alto_cm) || 0;
    const largoCm = parseFloat(formData.largo_cm) || 0;
    const anchoCm = parseFloat(formData.ancho_cm) || 0;
    const volumenCalculado = (altoCm * largoCm * anchoCm) / 1000000;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        setLoading(true);
        setError('');
        setUbicacionesAfectadas([]);

        const payload = {
            proveedor_id: parseInt(formData.proveedor_id),
            codigo: formData.codigo.trim(),
            descripcion: formData.descripcion.trim(),
            alto_cm: parseFloat(formData.alto_cm),
            largo_cm: parseFloat(formData.largo_cm),
            ancho_cm: parseFloat(formData.ancho_cm),
            peso_kg: parseFloat(formData.peso_kg),
        };

        try {
            if (productoEditar) {
                await api.put(`/maestros/productos/${productoEditar.id}`, payload);
            } else {
                await api.post('/maestros/productos', payload);
            }
            onSave(payload, Boolean(productoEditar));
            onClose();
        } catch (err) {
            const detail = err.response?.data?.detail;
            if (detail && typeof detail === 'object' && detail.code === 'capacidad_producto') {
                setError(detail.mensaje || 'No se puede guardar por capacidad insuficiente.');
                setUbicacionesAfectadas(Array.isArray(detail.ubicaciones) ? detail.ubicaciones : []);
                return;
            }
            setError(obtenerMensajeError(err, 'Ocurrió un error al guardar el producto.'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={productoEditar ? 'Editar producto' : 'Nuevo producto'}
            size="lg"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="producto-form" variant="primary" disabled={loading}>
                        {loading ? 'Guardando...' : 'Guardar'}
                    </Button>
                </>
            }
        >
            <form id="producto-form" onSubmit={handleSubmit} className="space-y-4">
                <fieldset disabled={loading} className="contents">
                <Alert>{error && <span className="whitespace-pre-line">{error}</span>}</Alert>

                {ubicacionesAfectadas.length > 0 && (
                    <div className="border border-danger rounded-control overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-danger-light text-danger">
                                <tr>
                                    <th className="px-2 py-2 text-left font-semibold">Ubicación</th>
                                    <th className="px-2 py-2 text-right font-semibold">Ocupación resultante</th>
                                    <th className="px-2 py-2 text-right font-semibold">Capacidad</th>
                                    <th className="px-2 py-2 text-right font-semibold">Exceso</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ubicacionesAfectadas.map((item) => (
                                    <tr key={item.ubicacion_id} className="border-t border-border">
                                        <td className="px-2 py-2 font-mono font-medium">{item.codigo_ubicacion}</td>
                                        <td className="px-2 py-2 text-right tabular-nums">
                                            {formatVolume(item.ocupado_m3)} m³ / {formatWeight(item.ocupado_kg)} kg
                                        </td>
                                        <td className="px-2 py-2 text-right tabular-nums">
                                            {formatVolume(item.capacidad_m3)} m³ / {formatWeight(item.capacidad_kg)} kg
                                        </td>
                                        <td className="px-2 py-2 text-right tabular-nums text-danger font-medium">
                                            {formatVolume(item.exceso_m3)} m³ / {formatWeight(item.exceso_kg)} kg
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Proveedor" required>
                        <Select name="proveedor_id" value={formData.proveedor_id} onChange={handleChange} required>
                            <option value="">Seleccione un proveedor...</option>
                            {proveedores.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.razon_social_nombre} ({p.ruc_ci})
                                </option>
                            ))}
                        </Select>
                    </Field>

                    <Field label="Código" required>
                        <Input
                            name="codigo"
                            value={formData.codigo}
                            onChange={handleChange}
                            placeholder="Ej: PROD-1002"
                            required
                        />
                    </Field>
                </div>

                <Field label="Descripción" required>
                    <Input
                        name="descripcion"
                        value={formData.descripcion}
                        onChange={handleChange}
                        placeholder="Ej: Aceite vegetal 1L caja x12"
                        required
                    />
                </Field>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {medidas.map((m) => (
                        <Field key={m.name} label={m.label} required>
                            <Input
                                type="number"
                                step="0.01"
                                min="0.01"
                                name={m.name}
                                value={formData[m.name]}
                                onChange={handleChange}
                                placeholder={m.placeholder}
                                required

                            />
                        </Field>
                    ))}
                </div>

                <Field label="Volumen unitario (m³)">
                    <Input value={`${formatVolume(volumenCalculado)} m³`} disabled />
                </Field>
                </fieldset>
            </form>
        </Modal>
    );
}