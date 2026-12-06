import { useState, useEffect } from 'react';
import { FileText } from 'lucide-react';
import api from '../api/axios';

import { usePaginatedList } from '../hooks/usePaginatedList';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterPanel } from '../components/ui/FilterPanel';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input } from '../components/ui/Field';
import { Combobox } from '../components/ui/Combobox';
import SearchBar from '../components/ui/SearchBar';
import { Pagination } from '../components/ui/Pagination';


const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = new Date();

const FILTROS_INICIALES = {
    // Rango por defecto: mes actual
    fecha_desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
    fecha_hasta: aISO(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)),
    nro_factura: '',
    nro_remision: '',
    codigo: '',
    proveedor_id: '',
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
        key: 'docs',
        header: 'Doc. referencia',
        render: (r) => (
            <div className="text-sm">
                <div><span className="text-muted">Fact:</span> {r.nro_factura || '-'}</div>
                <div><span className="text-muted">Rem:</span> {r.nro_remision || '-'}</div>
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
    { key: 'cantidad', header: 'Cant.', align: 'right', render: (r) => <span className="font-medium">{r.cantidad}</span> },
    { key: 'volumen', header: 'Vol (m³)', align: 'right', render: (r) => Number(r.volumen_total_m3).toFixed(6) },
    { key: 'peso', header: 'Peso (kg)', align: 'right', render: (r) => Number(r.peso_total_kg).toFixed(2) },
];

export default function ReporteIngresos() {
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    const [proveedores, setProveedores] = useState([]);
    // Los filtros solo se aplican al pulsar Consultar
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);

    useEffect(() => {
        api.get('/maestros/entidades', { params: { solo_activas: true } })
            .then((res) => {
                const data = Array.isArray(res.data) ? res.data : (res.data.items || []);
                setProveedores(data.filter((e) => e.activo !== false && (e.roles || []).some((r) => (r.nombre || '').toLowerCase() === 'proveedor')));
            })
            .catch(() => {});
    }, []);

    const {
        items: reporteData,
        total,
        totales,
        loading,
        pagina,
        setPagina,
        pageSize,
    } = usePaginatedList('/ingresos/reporte', { params: filtrosAplicados || {}, enabled: Boolean(filtrosAplicados) });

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
        setFiltrosAplicados(null);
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

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading} columns="md:grid-cols-3">
                <Field label="Proveedor">
                    <Combobox
                        {...prop('proveedor_id')}
                        placeholder="Buscar proveedor por nombre"
                        options={[
                            { value: '', label: 'Todos' },
                            ...proveedores.map((p) => ({ value: p.id, label: p.razon_social_nombre })),
                        ]}
                    />
                </Field>
                <Field label="Fecha desde"><Input type="date" {...prop('fecha_desde')} /></Field>
                <Field label="Fecha hasta"><Input type="date" {...prop('fecha_hasta')} /></Field>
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
                <Field label="Nro. factura"><Input placeholder="Ej: 001-001" {...prop('nro_factura')} /></Field>
                <Field label="Nro. remisión"><Input placeholder="Ej: REM-001" {...prop('nro_remision')} /></Field>
            </FilterPanel>

            <DataTable
                nowrap
                columns={columns}
                rows={reporteData}
                loading={loading}
                loadingText="Cargando reporte..."
                emptyText={
                    filtrosAplicados
                        ? (filtrosAplicados.codigo ? `Sin movimientos para «${filtrosAplicados.codigo}»` : "No se encontraron registros de ingreso con los filtros aplicados.")
                        : "Presione Consultar para ver el reporte."
                }
                footer={
                    total > 0 && (
                        // colSpan 7 + 3 celdas = las 10 columnas de la tabla
                        <tr>
                            <td colSpan={7} className="px-4 py-3 text-right">Totales acumulados</td>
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
        </div>
    );
}