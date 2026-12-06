import { Section } from '../ui/Section';
import { Field, Input } from '../ui/Field';
import { Combobox } from '../ui/Combobox';

export default function IngresoHeaderForm({ formData, onChange, entidades, vehiculos }) {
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Fila 1 */}
                <Field label="Proveedor" required>
                    <Combobox
                        name="proveedor_id"
                        value={formData.proveedor_id}
                        onChange={onChange}
                        required
                        placeholder="Buscar proveedor por RUC o nombre"
                        options={entidadOptions(proveedores)}
                    />
                </Field>

                <Field label="Nro. factura">
                    <Input name="nro_factura" value={formData.nro_factura} onChange={onChange}
                        placeholder="Ej: 001-001-000123" />
                </Field>

                <Field label="Nro. de remisión">
                    <Input name="nro_remision" value={formData.nro_remision} onChange={onChange}
                        placeholder="Ej: REM-00982" />
                </Field>

                {/* Fila 2 */}
                <Field label="Empresa de transporte">
                    <Combobox
                        name="empresa_transporte_id"
                        value={formData.empresa_transporte_id}
                        onChange={onChange}
                        placeholder="Buscar transportista por RUC o nombre"
                        options={entidadOptions(transportistas)}
                    />
                </Field>

                <Field label="Chofer">
                    <Combobox
                        name="chofer_id"
                        value={formData.chofer_id}
                        onChange={onChange}
                        placeholder="Buscar chofer por CI o nombre"
                        options={entidadOptions(choferes)}
                    />
                </Field>

                <Field label="Vehículo (matrícula)">
                    <Combobox
                        name="vehiculo_id"
                        value={formData.vehiculo_id}
                        onChange={onChange}
                        placeholder="Buscar vehículo por matrícula"
                        options={vehiculoOptions}
                    />
                </Field>
            </div>
        </Section>
    );
}