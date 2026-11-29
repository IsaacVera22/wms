import { Section } from '../ui/Section';
import { Field, Input, Select } from '../ui/Field';

export default function IngresoHeaderForm({ formData, onChange, entidades, vehiculos }) {
    // Entidades activas según su rol
    const proveedores = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'proveedor'));
    const transportistas = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'transporte'));
    const choferes = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'chofer'));

    return (
        <Section title="1. Datos generales de la recepción">
            <div className="grid grid-cols-1 gap-4">
                <Field label="Proveedor" required>
                    <Select name="proveedor_id" value={formData.proveedor_id} onChange={onChange} required>
                        <option value="">Seleccionar proveedor (RUC / nombre)</option>
                        {proveedores.map(p => (
                            <option key={p.id} value={p.id}>{p.ruc_ci} - {p.razon_social_nombre}</option>
                        ))}
                    </Select>
                </Field>
            </div>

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
                                {v.matricula} ({v.tipo.toUpperCase()} - {v.marca_modelo})
                            </option>
                        ))}
                    </Select>
                </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
                <Field label="Modalidad de ingreso" required>
                    <Select name="modalidad_ingreso" value={formData.modalidad_ingreso} onChange={onChange} required>
                        <option value="">Seleccionar modalidad</option>
                        <option value="compra_local">Compra local</option>
                        <option value="importacion">Importación</option>
                    </Select>
                </Field>

                <Field label="Orden de compra">
                    <Input name="orden_compra" value={formData.orden_compra} onChange={onChange}
                        placeholder="Ej: OC-2026-001" />
                </Field>

                <Field label="Nro. factura">
                    <Input name="nro_factura" value={formData.nro_factura} onChange={onChange}
                        placeholder="Ej: 001-001-000123" />
                </Field>
            </div>

            {!formData.modalidad_ingreso ? null : (
                formData.modalidad_ingreso === 'compra_local' ? (
                    // Compra local: solo la remisión
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Field label="Nro. remisión">
                            <Input name="nro_remision" value={formData.nro_remision} onChange={onChange}
                                placeholder="Ej: REM-00982" />
                        </Field>
                    </div>
                ) : (
                    // Importación: guía, despacho y contenedor, en un recuadro suave para marcar el cambio
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-surface-alt rounded-control">
                        <Field label="Guía de transporte">
                            <Input name="guia_transporte" value={formData.guia_transporte} onChange={onChange}
                                placeholder="Ej: CRT-991823" />
                        </Field>
                        <Field label="Despacho">
                            <Input name="despacho" value={formData.despacho} onChange={onChange}
                                placeholder="Ej: DSP-2026-44" />
                        </Field>
                        <Field label="Nro. contenedor">
                            <Input name="nro_contenedor" value={formData.nro_contenedor} onChange={onChange}
                                placeholder="Ej: MSCU1234567" />
                        </Field>
                    </div>
                )
            )}
        </Section>
    );
}