import { Section } from '../ui/Section';
import { Field, Input, FieldError } from '../ui/Field';
import { Combobox } from '../ui/Combobox';

export default function IngresoHeaderForm({ formData, onChange, entidades, vehiculos, documentoError, cargandoOpciones = false }) {
    const proveedores = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'proveedor'));
    const transportistas = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'transporte'));
    const choferes = entidades.filter(e => e.activo && e.roles.some(r => r.nombre === 'chofer'));

    const entidadOptions = (lista) => lista.map(e => ({
        value: e.id,
        label: `${e.ruc_ci} - ${e.razon_social_nombre}`,
    }));
    const vehiculoOptions = vehiculos.map(v => ({
        value: v.id,
        label: `${v.matricula} (${v.tipo?.toUpperCase()} - ${v.marca_modelo})`,
    }));

    return (
        <Section title="1. Datos generales de la recepción">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                <div className="md:col-span-1 pt-[13px]">
                    <h3 className="text-[13px] font-semibold mb-3 invisible" aria-hidden="true">Documento de respaldo * (completa al menos uno)</h3>
                    <Field label="Proveedor" required>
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
                </div>

                <div className="md:col-span-2 border border-slate-300 rounded-lg bg-slate-50/60 p-4 pt-3">
                    <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Documento de respaldo * (completa al menos uno)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Nro. factura">
                            <Input name="nro_factura" value={formData.nro_factura} onChange={onChange}
                                placeholder="Ej: 001-001-000123" invalid={documentoError} />
                        </Field>

                        <Field label="Nro. de remisión">
                            <Input name="nro_remision" value={formData.nro_remision} onChange={onChange}
                                placeholder="Ej: REM-00982" invalid={documentoError} />
                        </Field>
                    </div>
                    {documentoError && (
                        <FieldError>Ingresa el número de factura o de remisión</FieldError>
                    )}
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