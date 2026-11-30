import { useState, useEffect } from 'react';
import { FileText, Search } from 'lucide-react';
import api from '../api/axios';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterPanel } from '../components/ui/FilterPanel';
import { Badge } from '../components/ui/Badge';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { Pagination } from '../components/ui/Pagination';
import BuscadorProductoModal from '../components/ui/BuscadorProductoModal';

const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = new Date();

const FILTROS_INICIALES = {
    // Rango por defecto: mes actual
    creacion_desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
    creacion_hasta: aISO(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)),
    despacho_desde: '',
    despacho_hasta: '',
    status: '',
    consignatario_id: '',
    nro_factura: '',
    nro_remision: '',
    codigo: ''
};

// Mismos estados y colores que la pantalla de Egresos
const ESTADOS = {
    pendiente: { label: 'Pendiente', variant: 'warning' },
    procesado: { label: 'Procesado', variant: 'info' },
    entregado: { label: 'Entregado', variant: 'success' },
};

const formatearFecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '-');

const columns = [
    { key: 'creacion', header: 'Fecha creación', render: (r) => new Date(r.fecha_creacion).toLocaleString('es-PY') },
    { key: 'despacho', header: 'Despacho req.', render: (r) => formatearFecha(r.fecha_despacho_requerida) },
    { key: 'usuario', header: 'Usuario', render: (r) => r.usuario_egreso || '-' },
    { key: 'consignatario', header: 'Consignatario', render: (r) => r.consignatario_nombre },
    {
        key: 'transporte',
        header: 'Transp. / chofer / vehículo',
        render: (r) => (
            <div className="text-sm">
                <div>{r.empresa_transporte || 'S/T'}</div>
                <div className="text-muted">{r.chofer || 'S/C'} | {r.vehiculo || 'S/V'}</div>
            </div>
        ),
    },
    {
        key: 'estado',
        header: 'Estado',
        align: 'center',
        render: (r) => {
            const st = ESTADOS[r.status] || { label: r.status, variant: 'neutral' };
            return <Badge variant={st.variant}>{st.label}</Badge>;
        },
    },
    {
        key: 'docs',
        header: 'Doc. referencia',
        render: (r) => (
            <div className="text-sm">
                <div><span className="text-muted">Fact:</span> {r.nro_factura}</div>
                <div><span className="text-muted">Rem:</span> {r.nro_remision}</div>
            </div>
        ),
    },
    { key: 'codigo', header: 'Código', render: (r) => <span className="font-mono font-medium">{r.codigo}</span> },
    {
        key: 'descripcion',
        header: 'Descripción',
        render: (r) => <span className="block max-w-xs truncate" title={r.descripcion}>{r.descripcion}</span>,
    },
    { key: 'cantidad', header: 'Cant.', align: 'right', render: (r) => <span className="font-medium">{r.cantidad}</span> },
    { key: 'volumen', header: 'Vol (m³)', align: 'right', render: (r) => Number(r.volumen_total_m3).toFixed(6) },
    { key: 'peso', header: 'Peso (kg)', align: 'right', render: (r) => Number(r.peso_total_kg).toFixed(2) },
];

export default function ReporteEgresos() {
    const [consignatarios, setConsignatarios] = useState([]);
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    // Los filtros solo se aplican al pulsar Consultar
    const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [productosHistoricos, setProductosHistoricos] = useState([]);

    const abrirBuscador = async () => {
        if (productosHistoricos.length === 0) {
            try {
                const res = await api.get('/maestros/productos', { params: { con_existencia: true } });
                const data = Array.isArray(res.data) ? res.data : (res.data.items || []);
                setProductosHistoricos(data);
            } catch (err) {
                console.error(err);
            }
        }
        setIsModalOpen(true);
    };

    const {
        items: reporteData,
        total,
        totales,
        loading,
        pagina,
        setPagina,
        pageSize,
    } = usePaginatedList('/egresos/reporte', { params: filtrosAplicados });

    useEffect(() => {
        const cargarConsignatarios = async () => {
            try {
                const res = await api.get('/maestros/entidades', {
                    params: { rol: 'consignatario', solo_activas: true, page_size: 20 }
                });
                const data = Array.isArray(res?.data) ? res.data : (res?.data?.items || []);
                setConsignatarios(data);
            } catch (err) {
                console.error("Error al cargar consignatarios:", err);
            }
        };
        cargarConsignatarios();
    }, []);

    const handleChangeFilter = (e) => {
        const { name, value } = e.target;
        setFiltros(prev => ({ ...prev, [name]: value }));
    };

    const prop = (name) => ({ name, value: filtros[name], onChange: handleChangeFilter });

    const handleBuscar = (e) => {
        if (e) e.preventDefault();
        setFiltrosAplicados({ ...filtros });
    };

    const handleLimpiar = () => {
        setFiltros({ ...FILTROS_INICIALES });
        setFiltrosAplicados({ ...FILTROS_INICIALES });
    };

    const totalCantidad = totales?.cantidad ?? 0;
    const totalVolumen = Number(totales?.volumen ?? 0).toFixed(6);
    const totalPeso = Number(totales?.peso ?? 0).toFixed(2);

    return (
        <div className="space-y-4 pb-12">
            <PageHeader
                icon={FileText}
                title="Reporte de egresos de productos"
                description="Consulta detallada de pedidos de egresos con filtros combinados por cabecera y producto."
            />

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading}>
                <Field label="Creación desde"><Input type="date" {...prop('creacion_desde')} /></Field>
                <Field label="Creación hasta"><Input type="date" {...prop('creacion_hasta')} /></Field>
                <Field label="Despacho desde"><Input type="date" {...prop('despacho_desde')} /></Field>
                <Field label="Despacho hasta"><Input type="date" {...prop('despacho_hasta')} /></Field>
                <Field label="Estado">
                    <Select {...prop('status')}>
                        <option value="">Todos</option>
                        <option value="pendiente">Pendiente</option>
                        <option value="procesado">Procesado</option>
                        <option value="entregado">Entregado</option>
                    </Select>
                </Field>
                <Field label="Consignatario">
                    <Select {...prop('consignatario_id')}>
                        <option value="">Todos</option>
                        {consignatarios.map(c => (
                            <option key={c.id} value={c.id}>{c.razon_social_nombre}</option>
                        ))}
                    </Select>
                </Field>
                <Field label="Nro. factura"><Input placeholder="Ej: 001-001" {...prop('nro_factura')} /></Field>
                <Field label="Nro. remisión"><Input placeholder="Ej: REM-001" {...prop('nro_remision')} /></Field>
                <Field label="Código / SKU">
                    <div className="flex gap-2">
                        <Input
                            placeholder="Ej: PROD-01"
                            {...prop('codigo')}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleBuscar(e); } }}
                            className="flex-1"
                        />
                        <button
                            type="button"
                            onClick={abrirBuscador}
                            className="px-3 py-2 bg-white border border-border rounded-control hover:bg-surface-alt transition-colors text-muted hover:text-primary"
                        >
                            <Search className="w-4 h-4" />
                        </button>
                    </div>
                </Field>
            </FilterPanel>

            <DataTable
                nowrap
                columns={columns}
                rows={reporteData}
                loading={loading}
                loadingText="Cargando reporte..."
                emptyText="No se encontraron registros de egresos con los filtros aplicados."
                footer={
                    total > 0 && (
                        <tr>
                            <td colSpan={9} className="px-4 py-3 text-right">Totales acumulados</td>
                            <td className="px-4 py-3 text-right">{totalCantidad}</td>
                            <td className="px-4 py-3 text-right">{totalVolumen} m³</td>
                            <td className="px-4 py-3 text-right">{totalPeso} kg</td>
                        </tr>
                    )
                }
                pagination={
                    <Pagination
                        page={pagina}
                        pageSize={pageSize}
                        total={total}
                        onPageChange={setPagina}
                    />
                }
            />
            <BuscadorProductoModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                productos={productosHistoricos}
                onSelect={(producto) => {
                    setFiltros(prev => ({ ...prev, codigo: producto.codigo }));
                    setIsModalOpen(false);
                }}
            />
        </div>
    );
}