import { Section } from '../ui/Section';
import { Field, Input, FieldError } from '../ui/Field';
import { Combobox } from '../ui/Combobox';

const hoyLocal = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

export default function EgresoHeaderForm({ formData, onChange, entidades, vehiculos, documentoError, cargandoOpciones = false }) {
    const proveedores = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'proveedor'));
    const consignatarios = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'consignatario'));
    const transportistas = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'transporte'));
    const choferes = entidades.filter(e => e.activo && e.roles?.some(r => r.nombre === 'chofer'));

    const consignatarioSel = entidades.find(e => e.id === Number(formData.consignatario_id));

    const entidadOptions = (lista) => lista.map(e => ({
        value: e.id,
        label: `${e.ruc_ci} - ${e.razon_social_nombre}`,
    }));
    const vehiculoOptions = vehiculos.map(v => ({
        value: v.id,
        label: `${v.matricula} (${v.tipo?.toUpperCase()} - ${v.marca_modelo})`,
    }));

    return (
        <Section title="1. Datos generales de la salida">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Field label="Proveedor de la mercadería" required>
                    <Combobox
                        name="proveedor_id"
                        value={formData.proveedor_id}
                        onChange={onChange}
                        required
                        placeholder="Buscar proveedor por RUC o nombre"
                        emptyText="No hay proveedores registrados"
                        loading={cargandoOpciones}
                        options={entidadOptions(proveedores)}
                    />
                </Field>

                <Field label="Consignatario" required>
                    <Combobox
                        name="consignatario_id"
                        value={formData.consignatario_id}
                        onChange={onChange}
                        required
                        placeholder="Buscar por RUC o nombre"
                        minChars={1}
                        emptyText="No hay consignatarios registrados"
                        loading={cargandoOpciones}
                        options={consignatarios.map(cs => ({
                            value: cs.id,
                            label: `${cs.ruc_ci} - ${cs.razon_social_nombre}`,
                        }))}
                    />
                </Field>

                <Field label="Fecha de despacho requerida" required>
                    <Input type="date" name="fecha_despacho_requerida" value={formData.fecha_despacho_requerida}
                        onChange={onChange} min={hoyLocal()} required />
                </Field>
            </div>

            {/* Datos del consignatario seleccionado */}
            {consignatarioSel && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-surface-alt border border-border rounded-control text-sm">
                    <div>
                        <span className="block text-sm text-muted">Dirección de entrega</span>
                        <p className="font-medium">{consignatarioSel.direccion || 'Sin dirección registrada'}</p>
                    </div>
                    <div>
                        <span className="block text-sm text-muted">Teléfono / contacto</span>
                        <p className="font-medium">{consignatarioSel.telefono || 'Sin teléfono registrado'}</p>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 border border-slate-300 rounded-lg bg-slate-50/60 p-4 pt-3">
                    <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Documento de respaldo * (completa al menos uno)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Field label="Nro. factura">
                            <Input name="nro_factura" value={formData.nro_factura} onChange={onChange}
                                placeholder="Ej: 001-001-000123" invalid={documentoError} />
                        </Field>

                        <Field label="Nro. remisión">
                            <Input name="nro_remision" value={formData.nro_remision} onChange={onChange}
                                placeholder="Ej: REM-00982" invalid={documentoError} />
                        </Field>
                        {documentoError && (
                            <div className="self-end">
                                <FieldError>Ingresa el número de factura o de remisión</FieldError>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="border border-slate-300 rounded-lg bg-slate-50/60 p-4 pt-3">
                <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Datos de transporte (opcional)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Field label="Transportista">
                        <Combobox
                            name="empresa_transporte_id"
                            value={formData.empresa_transporte_id}
                            onChange={onChange}
                            clearable
                            placeholder="Buscar transportista por RUC o nombre"
                            emptyText="No hay transportistas registrados"
                            loading={cargandoOpciones}
                            options={entidadOptions(transportistas)}
                        />
                    </Field>

                    <Field label="Chofer">
                        <Combobox
                            name="chofer_id"
                            value={formData.chofer_id}
                            onChange={onChange}
                            clearable
                            placeholder="Buscar chofer por CI o nombre"
                            emptyText="No hay choferes registrados"
                            loading={cargandoOpciones}
                            options={entidadOptions(choferes)}
                        />
                    </Field>

                    <Field label="Vehículo (matrícula)">
                        <Combobox
                            name="vehiculo_id"
                            value={formData.vehiculo_id}
                            onChange={onChange}
                            clearable
                            placeholder="Buscar vehículo por matrícula"
                            emptyText="No hay vehículos registrados"
                            loading={cargandoOpciones}
                            options={vehiculoOptions}
                        />
                    </Field>
                </div>
            </div>
        </Section>
    );
}