import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Field, Input, Select } from '../ui/Field';

const TIPOS_VEHICULOS = [
    { id: 'camion', label: 'Camión' },
    { id: 'furgoneta', label: 'Furgoneta' },
    { id: 'automovil', label: 'Automóvil' },
    { id: 'motocicleta', label: 'Motocicleta' },
];

export function VehiculoModal({ isOpen, onClose, onSave, vehiculoEditar }) {
    const [formData, setFormData] = useState({
        tipo: 'camion',
        matricula: '',
        marca_modelo: '',
        capacidad_peso_kg: '',
        capacidad_volumen_m3: '',
    });

    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        if (vehiculoEditar) {
            setFormData({
                tipo: vehiculoEditar.tipo || 'camion',
                matricula: vehiculoEditar.matricula || '',
                marca_modelo: vehiculoEditar.marca_modelo || '',
                capacidad_peso_kg: vehiculoEditar.capacidad_peso_kg ?? '',
                capacidad_volumen_m3: vehiculoEditar.capacidad_volumen_m3 ?? '',
            });
        } else {
            setFormData({
                tipo: 'camion',
                matricula: '',
                marca_modelo: '',
                capacidad_peso_kg: '',
                capacidad_volumen_m3: '',
            });
        }
        setError('');
        setFieldErrors({});
    }, [vehiculoEditar, isOpen]);

    if (!isOpen) return null;

    const setCampo = (campo, valor) => {
        setFormData((prev) => ({ ...prev, [campo]: valor }));
        setFieldErrors((prev) => ({ ...prev, [campo]: null }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setFieldErrors({});

        const errores = {};

        if (!formData.tipo) {
            errores.tipo = 'El tipo de vehiculo es obligatorio.';
        }

        if (!formData.matricula || !formData.matricula.trim()) {
            errores.matricula = "La matricula es obligatoria.";
        }

        if (!formData.marca_modelo || !formData.marca_modelo.trim()) {
            errores.marca_modelo = "La marca y modelo son obligatorios.";
        }

        if (Object.keys(errores).length > 0) {
            setFieldErrors(errores);
            setError('Por favor completa todos los campos requeridos.');
            return;
        }

        const payload = {
            tipo: formData.tipo,
            matricula: formData.matricula.trim().toUpperCase(),
            marca_modelo: formData.marca_modelo.trim(),
            capacidad_peso_kg: formData.capacidad_peso_kg !== '' ? parseFloat(formData.capacidad_peso_kg): null,
            capacidad_volumen_m3: formData.capacidad_volumen_m3 !== '' ? parseFloat(formData.capacidad_volumen_m3): null,
        };

        try {
            setGuardando(true);
            await onSave(payload, vehiculoEditar?.id);
            onClose();
        } catch (err) {
            const msj = err.response?.data?.detail || err.message || 'Error al guardar vehiculo.';
            setError(msj);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={vehiculoEditar ? 'Editar vehículo' : 'Nuevo vehículo'}
            size="md"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="vehiculo-form" variant="primary" disabled={guardando}>
                        {guardando ? 'Guardando...' : 'Guardar'}
                    </Button>
                </>
            }
        >
            <form id="vehiculo-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Alert>{error}</Alert>

                <Field label="Tipo de vehículo" required error={fieldErrors.tipo}>
                    <Select
                        value={formData.tipo}
                        onChange={(e) => setCampo('tipo', e.target.value)}
                        invalid={!!fieldErrors.tipo}
                    >
                        {TIPOS_VEHICULOS.map((item) => (
                            <option key={item.id} value={item.id}>{item.label}</option>
                        ))}
                    </Select>
                </Field>

                <Field label="Matrícula / chapa" required error={fieldErrors.matricula}>
                    <Input
                        value={formData.matricula}
                        onChange={(e) => setCampo('matricula', e.target.value)}
                        invalid={!!fieldErrors.matricula}
                        placeholder="Ej: ABC-123"
                        className="font-mono uppercase" // 'uppercase' solo la muestra en mayúscula; el payload ya la convierte
                    />
                </Field>

                <Field label="Marca / modelo" required error={fieldErrors.marca_modelo}>
                    <Input
                        value={formData.marca_modelo}
                        onChange={(e) => setCampo('marca_modelo', e.target.value)}
                        invalid={!!fieldErrors.marca_modelo}
                        placeholder="Ej: Scania R450 / Toyota Hilux"
                    />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                    {/* Estas dos capacidades son opcionales: sin 'required' ni 'error' */}
                    <Field label="Capacidad peso (kg)">
                        <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.capacidad_peso_kg}
                            onChange={(e) => setCampo('capacidad_peso_kg', e.target.value)}
                            placeholder="Ej: 1500.00"
                        />
                    </Field>

                    <Field label="Capacidad vol. (m³)">
                        <Input
                            type="number"
                            step="0.0001"
                            min="0"
                            value={formData.capacidad_volumen_m3}
                            onChange={(e) => setCampo('capacidad_volumen_m3', e.target.value)}
                            placeholder="Ej: 12.5"
                        />
                    </Field>
                </div>
            </form>
        </Modal>
    );
}