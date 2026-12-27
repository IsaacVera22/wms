import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Field, Input } from '../ui/Field';
import api from '../../api/axios';
import { obtenerMensajeError } from '../../utils/apiError';
import { formatVolume, formatWeight } from '../../utils/format';

export const UbicacionModal = ({ isOpen, onClose, onSave, ubicacionEditar }) => {
    const [formData, setFormData] = useState(() => (
        ubicacionEditar
            ? {
                rack: ubicacionEditar.rack || '',
                modulo: ubicacionEditar.modulo ?? 1,
                nivel: ubicacionEditar.nivel ?? 1,
                capacidad_m3: ubicacionEditar.capacidad_m3 ?? '',
                capacidad_kg: ubicacionEditar.capacidad_kg ?? '',
            }
            : {
                rack: 'A',
                modulo: 1,
                nivel: 1,
                capacidad_m3: '',
                capacidad_kg: '',
            }
    ));

    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [guardando, setGuardando] = useState(false);
    const [capacidadActual, setCapacidadActual] = useState(null);
    const [cargandoOcupacion, setCargandoOcupacion] = useState(Boolean(ubicacionEditar?.id));

    useEffect(() => {
        if (!ubicacionEditar?.id) return undefined;

        let activo = true;
        api.get(`/maestros/ubicaciones/${ubicacionEditar.id}/capacidad`)
            .then((res) => {
                if (!activo) return;
                setCapacidadActual(res.data);
                setCargandoOcupacion(false);
            })
            .catch(() => {
                if (!activo) return;
                setCapacidadActual(null);
                setCargandoOcupacion(false);
            });

        return () => {
            activo = false;
        };
    }, [ubicacionEditar?.id]);

    if (!isOpen) return null;

    const esCuarentena = Boolean(ubicacionEditar?.es_cuarentena);
    const valorCodigo = (valor) => (valor === '' || valor === null || valor === undefined ? '?' : valor);
    const codigoVistaPrevia = `${formData.rack.trim().toUpperCase() || '?'}-${valorCodigo(formData.modulo)}-${valorCodigo(formData.nivel)}`;

    const setCampo = (campo, valor) => {
        setFormData((prev) => ({ ...prev, [campo]: valor }));
        setFieldErrors((prev) => ({ ...prev, [campo]: null }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (guardando) return;
        setError('');
        setFieldErrors({});

        const errores = {};

        if (!esCuarentena) {
            if (!formData.rack || !formData.rack.trim()) {
                errores.rack = 'El Rack es obligatorio (ej: A, B, C).';
            }

            if (formData.modulo === '' || Number(formData.modulo) <= 0) {
                errores.modulo = 'Ingresa un modulo valido (> 0).';
            }

            if (formData.nivel === '' || Number(formData.nivel) <= 0) {
                errores.nivel = 'Ingresa un nivel valido (> 0).';
            }
        }

        const capacidadM3 = Number(formData.capacidad_m3);
        if (formData.capacidad_m3 === '' || !Number.isFinite(capacidadM3) || capacidadM3 <= 0) {
            errores.capacidad_m3 = 'Ingresa una capacidad en m³ mayor que 0.';
        }

        const capacidadKg = Number(formData.capacidad_kg);
        if (formData.capacidad_kg === '' || !Number.isFinite(capacidadKg) || capacidadKg <= 0) {
            errores.capacidad_kg = 'Ingresa una capacidad en kg mayor que 0.';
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
            capacidad_m3: capacidadM3,
            capacidad_kg: capacidadKg,
        };

        try {
            setGuardando(true);
            await onSave(payload, ubicacionEditar?.id);
            onClose();
        } catch (err) {
            setError(obtenerMensajeError(err, 'Error al guardar la ubicacion.'));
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
                <fieldset disabled={guardando} className="contents">
                <Alert>{error}</Alert>

                {esCuarentena && (
                    <div className="p-3 text-sm rounded-control bg-warning-light text-warning">
                        La ubicación de cuarentena solo permite modificar su capacidad en m³ y kg.
                    </div>
                )}

                <div className="flex items-center justify-between px-3 py-2 bg-primary-light rounded-control">
                    <span className="text-sm text-muted">Código generado</span>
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
                            disabled={esCuarentena}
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
                            disabled={esCuarentena}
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
                            disabled={esCuarentena}
                        />
                    </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Capacidad de volumen (m³)" required error={fieldErrors.capacidad_m3}>
                        <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={formData.capacidad_m3}
                            onChange={(e) => setCampo('capacidad_m3', e.target.value)}
                            invalid={!!fieldErrors.capacidad_m3}
                            placeholder="Ej: 120.5"
                            className="font-mono"
                        />
                    </Field>

                    <Field label="Capacidad de peso (kg)" required error={fieldErrors.capacidad_kg}>
                        <Input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={formData.capacidad_kg}
                            onChange={(e) => setCampo('capacidad_kg', e.target.value)}
                            invalid={!!fieldErrors.capacidad_kg}
                            placeholder="Ej: 5000"
                            className="font-mono"
                        />
                    </Field>
                </div>

                {ubicacionEditar && (
                    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
                        <div className="font-medium text-primary-text">Ocupación actual</div>
                        {cargandoOcupacion ? (
                            <p className="text-muted">Consultando ocupación…</p>
                        ) : capacidadActual ? (
                            <>
                                <p className="flex justify-between gap-3">
                                    <span className="text-muted">Volumen</span>
                                    <span className="tabular-nums">
                                        {formatVolume(capacidadActual.ocupado_m3)} m³ / {formatVolume(capacidadActual.capacidad_m3)} m³
                                        {' '}(libre: {formatVolume(capacidadActual.disponible_m3)} m³)
                                    </span>
                                </p>
                                <p className="flex justify-between gap-3">
                                    <span className="text-muted">Peso</span>
                                    <span className="tabular-nums">
                                        {formatWeight(capacidadActual.ocupado_kg)} kg / {formatWeight(capacidadActual.capacidad_kg)} kg
                                        {' '}(libre: {formatWeight(capacidadActual.disponible_kg)} kg)
                                    </span>
                                </p>
                            </>
                        ) : (
                            <p className="text-muted">No se pudo consultar la ocupación actual.</p>
                        )}
                        <p className="text-xs text-muted pt-1">
                            La capacidad no puede quedar por debajo de la ocupación actual, incluyendo egresos pendientes.
                        </p>
                    </div>
                )}
                </fieldset>
            </form>
        </Modal>
    );
};
