import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { Field, FieldError, Input } from '../ui/Field';

const ROLES_DISPONIBLES = [
    { id: 'proveedor', label: 'Proveedor' },
    { id: 'transporte', label: 'Empresa de Transporte' },
    { id: 'chofer', label: 'Chofer' },
    { id: 'consignatario', label: 'Consignatario' },
];

export const EntidadModal = ({ isOpen, onClose, onSave, entidadEditar }) => {
    const [formData, setFormData] = useState({
        ruc_ci: '',
        razon_social_nombre: '',
        direccion: '',
        telefono: '',
        email: '',
        roles: [],
        activo: true,
    });
    
    // Estados para errores generales y específicos por campo
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        if (entidadEditar) {
            setFormData({
                ruc_ci: entidadEditar.ruc_ci || '',
                razon_social_nombre: entidadEditar.razon_social_nombre || '',
                direccion: entidadEditar.direccion || '',
                telefono: entidadEditar.telefono || '',
                email: entidadEditar.email || '',
                roles: entidadEditar.roles?.map(r => typeof r === 'object' ? r.nombre : r) || [],
                activo: entidadEditar.activo ?? true,
            });
        } else {
            setFormData({
                ruc_ci: '',
                razon_social_nombre: '',
                direccion: '',
                telefono: '',
                email: '',
                roles: [],
                activo: true,
            });
        }
        setError('');
        setFieldErrors({});
    }, [entidadEditar, isOpen]);

    if (!isOpen) return null;

    const handleRoleToggle = (rolId) => {
        setFormData((prev) => {
            const exists = prev.roles.includes(rolId);
            const updateRoles = exists
                ? prev.roles.filter((r) => r !== rolId)
                : [...prev.roles, rolId];
            return { ...prev, roles: updateRoles };
        });
    };

    const setCampo = (campo, valor) => {
        setFormData((prev) => ({ ...prev, [campo]: valor }));
        setFieldErrors((prev) => ({ ...prev, [campo]: null }));
    };

    // Función de validación del formato de Email
    const esEmailValido = (email) => {
        if (!email || email.trim() === '') return true; // Es opcional
        const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regexEmail.test(email.trim());
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setFieldErrors({});

        const errores = {};

        if (!formData.ruc_ci || !formData.ruc_ci.trim()) {
            errores.ruc_ci = 'El RUC o C.I. es obligatorio.';
        }

        if (!formData.razon_social_nombre || !formData.razon_social_nombre.trim()) {
            errores.razon_social_nombre = 'La razón social o nombre completo es obligatorio.';
        }

        // 1. Validar Email
        if (formData.email && !esEmailValido(formData.email)) {
            errores.email = 'Por favor, ingresa una dirección de correo válida (ej: usuario@dominio.com) o deje el campo en blanco si no la conoce.';
        }

        // 2. Validar Roles
        if (formData.roles.length === 0) {
            errores.roles = 'Debes seleccionar al menos un rol para la entidad.';
        }

        // Si hay errores de validación, detener el envío
        if (Object.keys(errores).length > 0) {
            setFieldErrors(errores);
            setError('Completa todos los campos requeridos.')
            return;
        }

        // Preparar payload enviando nulls en lugar de strings vacíos
        const payload = {
            ...formData,
            ruc_ci: formData.ruc_ci.trim(),
            razon_social_nombre: formData.razon_social_nombre.trim(),
            telefono: formData.telefono?.trim() ? formData.telefono.trim() : null,
            direccion: formData.direccion?.trim() ? formData.direccion.trim() : null,
            email: formData.email?.trim() ? formData.email.trim() : null,
        };

        try {
            setGuardando(true);
            await onSave(payload, entidadEditar?.id);
            onClose();
        } catch (err) {
            const mensajeDetalle = err.response?.data?.detail || err.message || 'Error al guardar la entidad.';
            setError(mensajeDetalle);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={entidadEditar ? 'Editar entidad' : 'Nueva entidad'}
            size="lg"
            closeOnBackdrop={false}
            footer={
                <>
                    <Button onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form="entidad-form" variant="primary" disabled={guardando}>
                        {guardando ? 'Guardando...' : 'Guardar'}
                    </Button>
                </>
            }
        >
            <form id="entidad-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Alert>{error}</Alert>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label="RUC / C.I." required error={fieldErrors.ruc_ci}>
                        <Input
                            value={formData.ruc_ci}
                            onChange={(e) => setCampo('ruc_ci', e.target.value)}
                            invalid={!!fieldErrors.ruc_ci}
                            placeholder="Ej: 80012345-6"
                            className="font-mono"
                        />
                    </Field>

                    <Field label="Razón social / nombre completo" required error={fieldErrors.razon_social_nombre} className="sm:col-span-2">
                        <Input
                            value={formData.razon_social_nombre}
                            onChange={(e) => setCampo('razon_social_nombre', e.target.value)}
                            invalid={!!fieldErrors.razon_social_nombre}
                            placeholder="Ej: Agropar S.A."
                        />
                    </Field>
                </div>

                <div>
                    <span className="block text-sm text-muted mb-1">Roles asignados *</span>
                    <div className={`flex flex-wrap gap-2 p-2 border rounded-control ${
                        fieldErrors.roles ? 'border-danger bg-danger-light' : 'border-border'
                    }`}>
                        {ROLES_DISPONIBLES.map((rol) => {
                            const isChecked = formData.roles.includes(rol.id);
                            return (
                                <label
                                    key={rol.id}
                                    className={`px-3 py-1.5 rounded-control text-sm font-medium cursor-pointer border transition-colors ${
                                        isChecked
                                            ? 'bg-primary text-white border-primary'
                                            : 'bg-surface text-app-text border-border hover:bg-surface-hover'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        className="hidden"
                                        checked={isChecked}
                                        onChange={() => handleRoleToggle(rol.id)}
                                    />
                                    {rol.label}
                                </label>
                            );
                        })}
                    </div>
                    <FieldError>{fieldErrors.roles}</FieldError>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Teléfono (opcional)" error={fieldErrors.telefono}>
                        <Input
                            value={formData.telefono}
                            onChange={(e) => setCampo('telefono', e.target.value)}
                            invalid={!!fieldErrors.telefono}
                            placeholder="Ej: +595 981 123456"
                        />
                    </Field>

                    <Field label="Email (opcional)" error={fieldErrors.email}>
                        <Input
                            type="email"
                            value={formData.email}
                            onChange={(e) => setCampo('email', e.target.value)}
                            invalid={!!fieldErrors.email}
                            placeholder="Ej: contacto@empresa.com"
                        />
                    </Field>
                </div>

                <Field label="Dirección (opcional)" error={fieldErrors.direccion}>
                    <Input
                        value={formData.direccion}
                        onChange={(e) => setCampo('direccion', e.target.value)}
                        invalid={!!fieldErrors.direccion}
                        placeholder="Ej: Av. Principal 123, Asunción"
                    />
                </Field>
            </form>
        </Modal>
    )
};