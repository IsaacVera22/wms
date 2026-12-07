import { useState, useEffect } from 'react';
import { Columns3, Download, FileText } from 'lucide-react';
import api from '../api/axios';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterPanel } from '../components/ui/FilterPanel';
import { Badge } from '../components/ui/Badge';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input, Select } from '../components/ui/Field';
import { Combobox } from '../components/ui/Combobox';
import SearchBar from '../components/ui/SearchBar';
import { Pagination } from '../components/ui/Pagination';
import { Button } from '../components/ui/Button';
import { ColumnasModal } from '../components/ui/ColumnasModal';
import { exportRowsToExcel, fetchAllPages } from '../utils/exportExcel';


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
    proveedor_id: '',
    nro_factura: '',
    nro_remision: '',
    codigo: ''
};

// Mismos estados y colores que la pantalla de Egresos
const ESTADOS = {
    pendiente: { label: 'Pendiente', variant: 'danger' },
    procesado: { label: 'Procesado', variant: 'warning' },
    entregado: { label: 'Entregado', variant: 'success' },
};

const formatearFecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '-');

const columns = [
    { key: 'creacion', header: 'Fecha creación', render: (r) => new Date(r.fecha_creacion).toLocaleString('es-PY') },
    { key: 'despacho', header: 'Despacho req.', render: (r) => formatearFecha(r.fecha_despacho_requerida) },
    { key: 'usuario', header: 'Usuario', render: (r) => r.usuario_egreso || '-' },
    { key: 'consignatario', header: 'Consignatario', render: (r) => r.consignatario_nombre },
    { key: 'transportista', header: 'Transportista', render: (r) => r.empresa_transporte || '' },
    { key: 'chofer', header: 'Chofer', render: (r) => r.chofer || '' },
    { key: 'vehiculo', header: 'Vehículo', render: (r) => <span className="font-mono">{r.vehiculo || ''}</span> },
    {
        key: 'estado',
        header: 'Estado',
        align: 'center',
        render: (r) => {
            const st = ESTADOS[r.status] || { label: r.status, variant: 'neutral' };
            return <Badge variant={st.variant}>{st.label}</Badge>;
        },
    },
    { key: 'factura', header: 'Factura', render: (r) => <span className="font-mono">{r.nro_factura || ''}</span> },
    { key: 'remision', header: 'Remisión', render: (r) => <span className="font-mono">{r.nro_remision || ''}</span> },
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

const columnasExcel = [
    { key: 'creacion', label: 'Fecha creación', getValue: (r) => new Date(r.fecha_creacion).toLocaleString('es-PY') },
    { key: 'despacho', label: 'Despacho requerido', getValue: (r) => formatearFecha(r.fecha_despacho_requerida) },
    { key: 'usuario', label: 'Usuario', getValue: (r) => r.usuario_egreso || '' },
    { key: 'consignatario', label: 'Consignatario', getValue: (r) => r.consignatario_nombre || '' },
    { key: 'transportista', label: 'Transportista', getValue: (r) => r.empresa_transporte || '' },
    { key: 'chofer', label: 'Chofer', getValue: (r) => r.chofer || '' },
    { key: 'vehiculo', label: 'Vehículo', getValue: (r) => r.vehiculo || '' },
    { key: 'estado', label: 'Estado', getValue: (r) => (ESTADOS[r.status]?.label || r.status || '') },
    { key: 'factura', label: 'Factura', getValue: (r) => r.nro_factura || '' },
    { key: 'remision', label: 'Remisión', getValue: (r) => r.nro_remision || '' },
    { key: 'codigo', label: 'Código', getValue: (r) => r.codigo || '' },
    { key: 'descripcion', label: 'Descripción', getValue: (r) => r.descripcion || '' },
    { key: 'cantidad', label: 'Cantidad', getValue: (r) => r.cantidad ?? '' },
    { key: 'volumen', label: 'Volumen (m³)', getValue: (r) => Number(r.volumen_total_m3 ?? 0).toFixed(6) },
    { key: 'peso', label: 'Peso (kg)', getValue: (r) => Number(r.peso_total_kg ?? 0).toFixed(2) },
];

const columnasOpciones = columnasExcel.map(({ key, label }) => ({ key, label }));
const columnasIniciales = columnasExcel.map((c) => c.key);

export default function ReporteEgresos() {
    const [consignatarios, setConsignatarios] = useState([]);
    const [proveedores, setProveedores] = useState([]);
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    // Los filtros solo se aplican al pulsar Consultar
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [mostrarColumnas, setMostrarColumnas] = useState(false);
    const [columnasVisibles, setColumnasVisibles] = useState(columnasIniciales);
    const [exportando, setExportando] = useState(false);


    const {
        items: reporteData,
        total,
        totales,
        loading,
        pagina,
        setPagina,
        pageSize,
    } = usePaginatedList('/egresos/reporte', { params: filtrosAplicados || {}, enabled: Boolean(filtrosAplicados) });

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
        api.get('/maestros/entidades', { params: { solo_activas: true } })
            .then((res) => {
                const data = Array.isArray(res?.data) ? res.data : (res?.data?.items || []);
                setProveedores(data.filter((e) => e.activo !== false && (e.roles || []).some((r) => (r.nombre || '').toLowerCase() === 'proveedor')));
            })
            .catch(() => {});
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
        setFiltrosAplicados(null);
    };

    const totalCantidad = totales?.cantidad ?? 0;
    const totalVolumen = Number(totales?.volumen ?? 0).toFixed(6);
    const totalPeso = Number(totales?.peso ?? 0).toFixed(2);

    const columnasTabla = columns.filter((c) => columnasVisibles.includes(c.key));
    const columnasParaExcel = columnasExcel.filter((c) => columnasVisibles.includes(c.key));
    const indiceCantidad = columnasTabla.findIndex((c) => c.key === 'cantidad');
    const colSpanTotales = indiceCantidad >= 0 ? indiceCantidad : Math.max(columnasTabla.length - 3, 0);
    const mostrarCantidad = columnasVisibles.includes('cantidad');
    const mostrarVolumen = columnasVisibles.includes('volumen');
    const mostrarPeso = columnasVisibles.includes('peso');

    const handleExportar = async () => {
        if (!filtrosAplicados || total === 0 || columnasParaExcel.length === 0 || exportando) return;
        setExportando(true);
        try {
            const rows = await fetchAllPages('/egresos/reporte', filtrosAplicados || {});
            exportRowsToExcel({ rows, columns: columnasParaExcel, fileName: 'reporte_egresos' });
        } catch (e) {
            console.error('Error exportando excel:', e);
            alert('No se pudo generar el Excel.');
        } finally {
            setExportando(false);
        }
    };

    return (
        <div className="space-y-4 pb-12">
            <PageHeader
                icon={FileText}
                title="Reporte de egresos de productos"
                description="Consulta detallada de pedidos de egresos con filtros combinados por cabecera y producto."
            />

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading} columns="md:grid-cols-4">
                <Field label="Proveedor" className="md:col-span-2">
                    <Combobox
                        {...prop('proveedor_id')}
                        placeholder="Buscar proveedor por nombre"
                        options={[
                            { value: '', label: 'Todos' },
                            ...proveedores.map((p) => ({ value: p.id, label: p.razon_social_nombre })),
                        ]}
                    />
                </Field>
                <Field label="Consignatario" className="md:col-span-2">
                    <Combobox
                        {...prop('consignatario_id')}
                        placeholder="Buscar consignatario por RUC o nombre"
                        minChars={1}
                        options={[
                            { value: '', label: 'Todos' },
                            ...consignatarios.map((c) => ({
                                value: c.id,
                                label: `${c.ruc_ci} - ${c.razon_social_nombre}`,
                            })),
                        ]}
                    />
                </Field>
                <Field label="Creación desde"><Input type="date" {...prop('creacion_desde')} /></Field>
                <Field label="Creación hasta"><Input type="date" {...prop('creacion_hasta')} /></Field>
                <Field label="Despacho desde"><Input type="date" {...prop('despacho_desde')} /></Field>
                <Field label="Despacho hasta"><Input type="date" {...prop('despacho_hasta')} /></Field>
                <Field label="Código / SKU">
                    <SearchBar
                        value={filtros.codigo}
                        onChange={(e) => setFiltros(prev => ({ ...prev, codigo: e.target.value }))}
                        onEnter={handleBuscar}
                        onClear={() => setFiltros(prev => ({ ...prev, codigo: '' }))}
                        placeholder="Escribe el código y presiona Enter"
                        tooltip="Buscar producto"
                        showLupa={false}
                    />
                </Field>
                <Field label="Estado">
                    <Select {...prop('status')}>
                        <option value="">Todos</option>
                        <option value="pendiente">Pendiente</option>
                        <option value="procesado">Procesado</option>
                        <option value="entregado">Entregado</option>
                    </Select>
                </Field>
                <Field label="Nro. factura"><Input placeholder="Ej: 001-001" {...prop('nro_factura')} /></Field>
                <Field label="Nro. remisión"><Input placeholder="Ej: REM-001" {...prop('nro_remision')} /></Field>
            </FilterPanel>

            <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setMostrarColumnas(true)}>
                    <Columns3 className="w-4 h-4" />
                    Columnas
                </Button>
                <Button
                    variant="secondary"
                    onClick={handleExportar}
                    disabled={!filtrosAplicados || total === 0 || exportando || columnasParaExcel.length === 0}
                >
                    <Download className="w-4 h-4" />
                    {exportando ? 'Descargando…' : 'Descargar Excel'}
                </Button>
            </div>

            <DataTable
                nowrap
                columns={columnasTabla}
                rows={reporteData}
                loading={loading}
                loadingText="Cargando reporte..."
                emptyText={
                    filtrosAplicados
                        ? (filtrosAplicados.codigo ? `Sin movimientos para «${filtrosAplicados.codigo}»` : "No se encontraron registros de egresos con los filtros aplicados.")
                        : "Presione Consultar para ver el reporte."
                }
                footer={
                    total > 0 && columnasTabla.length > 0 && (mostrarCantidad || mostrarVolumen || mostrarPeso) && (
                        <tr>
                            {colSpanTotales > 0 && <td colSpan={colSpanTotales} className="px-4 py-3 text-right">Totales acumulados</td>}
                            {mostrarCantidad && <td className="px-4 py-3 text-right">{totalCantidad}</td>}
                            {mostrarVolumen && <td className="px-4 py-3 text-right">{totalVolumen} m³</td>}
                            {mostrarPeso && <td className="px-4 py-3 text-right">{totalPeso} kg</td>}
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

            <ColumnasModal
                isOpen={mostrarColumnas}
                onClose={() => setMostrarColumnas(false)}
                columns={columnasOpciones}
                selectedKeys={columnasVisibles}
                onApply={(keys) => { setColumnasVisibles(keys); setMostrarColumnas(false); }}
            />
        </div>
    );
}