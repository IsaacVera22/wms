import { Section } from '../ui/Section';
import { Field, Input, Select } from '../ui/Field';

export default function EgresoHeaderForm({ formData, onChange, entidades, vehiculos }) {
    const consignatarios = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'consignatario'));
    const transportistas = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'transporte'));
    const choferes = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'chofer'));

    const consignatarioSel = entidades.find(e => e.id === Number(formData.consignatario_id));

    return (
        <Section title="1. Datos generales de la salida">
            <div className="grid grid-cols-1 gap-4">
                <Field label="Consignatario" required>
                    <Select name="consignatario_id" value={formData.consignatario_id} onChange={onChange} required>
                        <option value="">Seleccionar consignatario</option>
                        {consignatarios.map(cs => (
                            <option key={cs.id} value={cs.id}>{cs.ruc_ci} - {cs.razon_social_nombre}</option>
                        ))}
                    </Select>
                </Field>
            </div>

            {/* Ficha del consignatario elegido (debería existir siempre, porque el maestro la exige) */}
            {consignatarioSel && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-surface-alt rounded-control text-sm">
                    <div>
                        <span className="block text-xs text-muted">Dirección de entrega</span>
                        <p className="font-medium">{consignatarioSel.direccion || 'Sin dirección registrada'}</p>
                    </div>
                    <div>
                        <span className="block text-xs text-muted">Teléfono / contacto</span>
                        <p className="font-medium">{consignatarioSel.telefono || 'Sin teléfono registrado'}</p>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Empresa de transporte">
                    <Select name="empresa_transporte_id" value={formData.empresa_transporte_id} onChange={onChange}>
                        <option value="">Seleccionar transportista</option>
                        {transportistas.map(t => (
                            <option key={t.id} value={t.id}>{t.ruc_ci} - {t.razon_social_nombre}</option>
                        ))}
                    </Select>
                </Field>

                <Field label="Chofer">
                    <Select name="chofer_id" value={formData.chofer_id} onChange={onChange}>
                        <option value="">Seleccionar chofer (CI / nombre)</option>
                        {choferes.map(ch => (
                            <option key={ch.id} value={ch.id}>{ch.ruc_ci} - {ch.razon_social_nombre}</option>
                        ))}
                    </Select>
                </Field>

                <Field label="Vehículo (matrícula)">
                    <Select name="vehiculo_id" value={formData.vehiculo_id} onChange={onChange}>
                        <option value="">Seleccionar vehículo</option>
                        {vehiculos.map(v => (
                            <option key={v.id} value={v.id}>
                                {v.matricula} ({v.tipo?.toUpperCase()} - {v.marca_modelo})
                            </option>
                        ))}
                    </Select>
                </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
                <Field label="Nro. factura" required>
                    <Input name="nro_factura" value={formData.nro_factura} onChange={onChange}
                        placeholder="Ej: 001-001-000123" required />
                </Field>

                <Field label="Nro. remisión" required>
                    <Input name="nro_remision" value={formData.nro_remision} onChange={onChange}
                        placeholder="Ej: REM-00982" required />
                </Field>

                <Field label="Fecha de despacho requerida" required>
                    <Input type="date" name="fecha_despacho_requerida" value={formData.fecha_despacho_requerida}
                        onChange={onChange} required />
                </Field>
            </div>
        </Section>
    );
}