import { useState } from 'react';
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
    fecha_desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
    fecha_hasta: aISO(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)),
    modalidad_ingreso: '',
    nro_factura: '',
    nro_remision: '',
    despacho: '',
    codigo: ''
};

// Las columnas no dependen de ningún estado, así que van fuera del componente
const columns = [
    { key: 'fecha', header: 'Fecha ingreso', render: (r) => new Date(r.fecha_ingreso).toLocaleString('es-PY') },
    { key: 'usuario', header: 'Usuario', render: (r) => r.usuario_ingreso },
    { key: 'proveedor', header: 'Proveedor', render: (r) => r.proveedor_nombre || '-' },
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
        key: 'modalidad',
        header: 'Modalidad',
        align: 'center',
        render: (r) =>
            r.modalidad_ingreso === 'importacion'
                ? <Badge variant="info">Importación</Badge>
                : <Badge variant="success">Compra local</Badge>,
    },
    {
        key: 'docs',
        header: 'Doc. referencia',
        render: (r) => (
            <div className="text-sm">
                <div><span className="text-muted">Fact:</span> {r.nro_factura || '-'}</div>
                {r.modalidad_ingreso === 'compra_local' ? (
                    <div><span className="text-muted">Rem:</span> {r.nro_remision || '-'}</div>
                ) : (
                    <>
                        <div><span className="text-muted">Guía:</span> {r.guia_transporte || '-'}</div>
                        <div><span className="text-muted">Desp:</span> {r.despacho || '-'}</div>
                        {r.nro_contenedor && <div><span className="text-muted">Cont:</span> {r.nro_contenedor}</div>}
                    </>
                )}
            </div>
        ),
    },
    { key: 'codigo', header: 'Código', render: (r) => <span className="font-mono font-medium">{r.codigo}</span> },
    {
        key: 'descripcion',
        header: 'Descripción',
        // truncate corta el texto largo con "..."; title muestra el texto completo al pasar el mouse
        render: (r) => <span className="block max-w-xs truncate" title={r.descripcion}>{r.descripcion}</span>,
    },
    { key: 'lote', header: 'Lote', align: 'center', render: (r) => <span className="font-mono">{r.lote}</span> },
    { key: 'cantidad', header: 'Cant.', align: 'right', render: (r) => <span className="font-medium">{r.cantidad}</span> },
    { key: 'volumen', header: 'Vol (m³)', align: 'right', render: (r) => Number(r.volumen_total_m3).toFixed(6) },
    { key: 'peso', header: 'Peso (kg)', align: 'right', render: (r) => Number(r.peso_total_kg).toFixed(2) },
];

export default function ReporteIngresos() {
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
    } = usePaginatedList('/ingresos/reporte', { params: filtrosAplicados });

    const handleChangeFilter = (e) => {
        const { name, value } = e.target;
        setFiltros(prev => ({ ...prev, [name]: value }));
    };

    // Atajo: devuelve name, value y onChange de un filtro, para no repetirlos en cada campo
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
                title="Reporte de ingresos de productos"
                description="Consulta detallada de recepciones con filtros combinados por cabecera y producto."
            />

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading}>
                <Field label="Fecha desde"><Input type="date" {...prop('fecha_desde')} /></Field>
                <Field label="Fecha hasta"><Input type="date" {...prop('fecha_hasta')} /></Field>
                <Field label="Modalidad">
                    <Select {...prop('modalidad_ingreso')}>
                        <option value="">Todas</option>
                        <option value="compra_local">Compra local</option>
                        <option value="importacion">Importación</option>
                    </Select>
                </Field>
                <Field label="Nro. factura"><Input placeholder="Ej: 001-001" {...prop('nro_factura')} /></Field>
                <Field label="Nro. remisión"><Input placeholder="Ej: REM-001" {...prop('nro_remision')} /></Field>
                <Field label="Despacho"><Input placeholder="Ej: DSP-2026" {...prop('despacho')} /></Field>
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
                emptyText="No se encontraron registros de ingreso con los filtros aplicados."
                footer={
                    total > 0 && (
                        // colSpan 9 + 3 celdas = las 12 columnas de la tabla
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