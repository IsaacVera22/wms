import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Field, Input } from '../ui/Field';
export const UbicacionModal = ({ isOpen, onClose, onSave, ubicacionEditar }) => {
    const [formData, setFormData] = useState({
        rack: '',
        modulo: 1,
        nivel: 1,
        capacidad_peso_kg: '',
        capacidad_volumen_m3: '',
        es_cuarentena: false,
    });

    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        if (ubicacionEditar) {
            setFormData({
                rack: ubicacionEditar.rack || '',
                modulo: ubicacionEditar.modulo || 1,
                nivel: ubicacionEditar.nivel || 1,
                capacidad_peso_kg: ubicacionEditar.capacidad_peso_kg || '',
                capacidad_volumen_m3: ubicacionEditar.capacidad_volumen_m3 || '',
                es_cuarentena: ubicacionEditar.es_cuarentena ?? false,
            });
        } else {
            setFormData({
                rack: 'A',
                modulo: 1,
                nivel: 1,
                capacidad_peso_kg: 1000,
                capacidad_volumen_m3: 1.5,
                es_cuarentena: false,
            });
        }
        setError('');
        setFieldErrors({});
    }, [ubicacionEditar, isOpen]);

    if (!isOpen) return null;

    const codigoVistaPrevia = `${formData.rack.trim().toUpperCase() || '?'}-${formData.modulo || '?'}-${formData.nivel || '?'}`;

    const setCampo = (campo, valor) => {
        setFormData((prev) => ({ ...prev, [campo]: valor }));
        setFieldErrors((prev) => ({ ...prev, [campo]: null }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setFieldErrors({});

        const errores = {};

        if (!formData.rack || !formData.rack.trim()) {
            errores.rack = 'El Rack es obligatorio (ej: A, B, C).';
        }

        if (!formData.modulo || Number(formData.modulo) <= 0) {
            errores.modulo = 'Ingresa un modulo valido (> 0).';
        }

        if (!formData.nivel || Number(formData.nivel) <= 0) {
            errores.nivel = 'Ingresa un nivel valido (> 0).';
        }

        if (!formData.capacidad_peso_kg || Number(formData.capacidad_peso_kg) <= 0) {
            errores.capacidad_peso_kg = 'El peso maximo en kg debe ser mayor a 0.';
        }

        if (!formData.capacidad_volumen_m3 || Number(formData.capacidad_volumen_m3) <= 0) {
            errores.capacidad_volumen_m3 = 'El volumen en m3 debe ser mayor a 0.';
        }

        if (Object.keys(errores).length > 0) {
            setFieldErrors(errores);
            setError('Por favor corrige los campos marcados en rojo.');
            return;
        }

        const payload = {
            rack: formData.rack.trim().toUpperCase(),
            modulo: Number(formData.modulo),
            nivel: Number(formData.nivel),
            capacidad_peso_kg: Number(formData.capacidad_peso_kg),
            capacidad_volumen_m3: Number(formData.capacidad_volumen_m3),
            es_cuarentena: formData.es_cuarentena,
        };

        try {
            setGuardando(true);
            await onSave(payload, ubicacionEditar?.id);
            onClose();
        } catch (err) {
            const mensajeDetalle =
                err.response?.data?.detail || err.message || 'Error al guardar la ubicacion.';
            setError(mensajeDetalle);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={ubicacionEditar ? 'Editar ubicación' : 'Nueva ubicación'}
            size="md"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="ubicacion-form" variant="primary" disabled={guardando}>
                        {guardando ? 'Guardando...' : 'Guardar'}
                    </Button>
                </>
            }
        >
            <form id="ubicacion-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Alert>{error}</Alert>

                {/* Vista previa del código: se actualiza mientras escribes rack, módulo y nivel */}
                <div className="flex items-center justify-between px-3 py-2 bg-primary-light rounded-control">
                    <span className="text-xs text-muted">Código generado</span>
                    <span className="font-mono font-medium text-primary-text">{codigoVistaPrevia}</span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <Field label="Rack" required error={fieldErrors.rack}>
                        <Input
                            value={formData.rack}
                            onChange={(e) => setCampo('rack', e.target.value.toUpperCase())}
                            invalid={!!fieldErrors.rack}
                            placeholder="Ej: A"
                            maxLength={10}
                            className="font-mono uppercase"
                        />
                    </Field>

                    <Field label="Módulo" required error={fieldErrors.modulo}>
                        <Input
                            type="number"
                            min="1"
                            value={formData.modulo}
                            onChange={(e) => setCampo('modulo', e.target.value)}
                            invalid={!!fieldErrors.modulo}
                            placeholder="1"
                            className="font-mono"
                        />
                    </Field>

                    <Field label="Nivel" required error={fieldErrors.nivel}>
                        <Input
                            type="number"
                            min="1"
                            value={formData.nivel}
                            onChange={(e) => setCampo('nivel', e.target.value)}
                            invalid={!!fieldErrors.nivel}
                            placeholder="1"
                            className="font-mono"
                        />
                    </Field>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <Field label="Cap. peso (kg)" required error={fieldErrors.capacidad_peso_kg}>
                        <Input
                            type="number"
                            step="0.01"
                            min="0.1"
                            value={formData.capacidad_peso_kg}
                            onChange={(e) => setCampo('capacidad_peso_kg', e.target.value)}
                            invalid={!!fieldErrors.capacidad_peso_kg}
                            placeholder="Ej: 1000.00"
                            className="font-mono"
                        />
                    </Field>

                    <Field label="Cap. volumen (m³)" required error={fieldErrors.capacidad_volumen_m3}>
                        <Input
                            type="number"
                            step="0.0001"
                            min="0.0001"
                            value={formData.capacidad_volumen_m3}
                            onChange={(e) => setCampo('capacidad_volumen_m3', e.target.value)}
                            invalid={!!fieldErrors.capacidad_volumen_m3}
                            placeholder="Ej: 1.5000"
                            className="font-mono"
                        />
                    </Field>
                </div>

                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={formData.es_cuarentena}
                        onChange={(e) => setCampo('es_cuarentena', e.target.checked)}
                        className="w-4 h-4 accent-primary"
                    />
                    <span>Ubicación reservada para cuarentena / control de calidad</span>
                </label>
            </form>
        </Modal>
    );
};