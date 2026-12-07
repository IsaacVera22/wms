import { useState, useEffect } from 'react';
import { ClipboardList, Columns3, Download } from 'lucide-react';
import api from '../api/axios';

import { usePaginatedList } from '../hooks/usePaginatedList';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterPanel } from '../components/ui/FilterPanel';
import { Badge } from '../components/ui/Badge';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input } from '../components/ui/Field';
import { Combobox } from '../components/ui/Combobox';
import SearchBar from '../components/ui/SearchBar';
import { Pagination } from '../components/ui/Pagination';
import { Button } from '../components/ui/Button';
import { ColumnasModal } from '../components/ui/ColumnasModal';
import { exportRowsToExcel, fetchAllPages } from '../utils/exportExcel';


const FILTROS_INICIALES = {
    codigo: '',
    proveedor_id: '',
    fecha_desde: '',
    fecha_hasta: ''
};

const columns = [
    { key: 'fecha', header: 'Fecha', render: (r) => new Date(r.fecha).toLocaleString('es-PY') },
    {
        key: 'tipo',
        header: 'Tipo',
        align: 'center',
        render: (r) =>
            r.tipo === 'ingreso'
                ? <Badge variant="success">Ingreso</Badge>
                : <Badge variant="danger">Egreso</Badge>,
    },
    { key: 'codigo', header: 'Código', render: (r) => <span className="font-mono font-medium">{r.codigo}</span> },
    {
        key: 'descripcion',
        header: 'Descripción',
        render: (r) => <span className="block max-w-xs truncate" title={r.descripcion}>{r.descripcion}</span>,
    },
    { key: 'fi', header: 'Factura ingreso', render: (r) => <span className="font-mono">{r.factura_ingreso || '-'}</span> },
    { key: 'fe', header: 'Factura egreso', render: (r) => <span className="font-mono">{r.factura_egreso || '-'}</span> },
    {
        key: 'cantidad',
        header: 'Cantidad',
        align: 'right',
        // Verde y con "+" si entra mercadería; rojo si sale
        render: (r) => (
            <span className={`font-medium ${r.cantidad > 0 ? 'text-success' : 'text-danger'}`}>
                {r.cantidad > 0 ? `+${r.cantidad}` : r.cantidad}
            </span>
        ),
    },
    { key: 'saldo', header: 'Saldo', align: 'right', render: (r) => <span className="font-medium">{r.saldo}</span> },
];

const columnasExcel = [
    { key: 'fecha', label: 'Fecha', getValue: (r) => new Date(r.fecha).toLocaleString('es-PY') },
    { key: 'tipo', label: 'Tipo', getValue: (r) => (r.tipo === 'ingreso' ? 'Ingreso' : 'Egreso') },
    { key: 'codigo', label: 'Código', getValue: (r) => r.codigo || '' },
    { key: 'descripcion', label: 'Descripción', getValue: (r) => r.descripcion || '' },
    { key: 'fi', label: 'Factura ingreso', getValue: (r) => r.factura_ingreso || '' },
    { key: 'fe', label: 'Factura egreso', getValue: (r) => r.factura_egreso || '' },
    { key: 'cantidad', label: 'Cantidad', getValue: (r) => r.cantidad ?? '' },
    { key: 'saldo', label: 'Saldo', getValue: (r) => r.saldo ?? '' },
];

const columnasOpciones = columnasExcel.map(({ key, label }) => ({ key, label }));
const columnasIniciales = columnasExcel.map((c) => c.key);

export default function Kardex() {
    const [buscado, setBuscado] = useState(false);
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    const [proveedores, setProveedores] = useState([]);
    const [errorCodigo, setErrorCodigo] = useState('');
    const [mostrarColumnas, setMostrarColumnas] = useState(false);
    const [columnasVisibles, setColumnasVisibles] = useState(columnasIniciales);
    const [exportando, setExportando] = useState(false);

    useEffect(() => {
        api.get('/maestros/entidades', { params: { solo_activas: true } })
            .then((res) => {
                const data = Array.isArray(res.data) ? res.data : (res.data.items || []);
                setProveedores(data.filter((e) => e.activo !== false && (e.roles || []).some((r) => (r.nombre || '').toLowerCase() === 'proveedor')));
            })
            .catch(() => {});
    }, []);


    const ejecutarBusqueda = (codigo) => {
        const valor = (codigo ?? filtros.codigo).trim();
        if (!valor) {
            setErrorCodigo('Ingresa un código / SKU para consultar el kardex.');
            return;
        }
        setErrorCodigo('');
        const nuevo = { ...filtros, codigo: valor };
        setFiltros(nuevo);
        const params = {};
        Object.keys(nuevo).forEach(key => {
            if (nuevo[key]) params[key] = nuevo[key];
        });
        setFiltrosAplicados(params);
        setBuscado(true);
    };

    const {
        items: kardexData,
        total,
        loading,
        pagina,
        setPagina,
        pageSize,
    } = usePaginatedList('/kardex', {
        params: filtrosAplicados || {},
        enabled: buscado,
    });

    const handleChangeFilter = (e) => {
        const { name, value } = e.target;
        setFiltros(prev => ({ ...prev, [name]: value }));
    };

    const prop = (name) => ({ name, value: filtros[name], onChange: handleChangeFilter });

    const handleBuscar = (e) => {
        if (e) e.preventDefault();
        ejecutarBusqueda();
    };

    const handleLimpiar = () => {
        setFiltros(FILTROS_INICIALES);
        setFiltrosAplicados(null);
        setBuscado(false);
        setErrorCodigo('');
    };

    const columnasTabla = columns.filter((c) => columnasVisibles.includes(c.key));
    const columnasParaExcel = columnasExcel.filter((c) => columnasVisibles.includes(c.key));

    const handleExportar = async () => {
        if (!buscado || total === 0 || columnasParaExcel.length === 0 || exportando) return;
        setExportando(true);
        try {
            const rows = await fetchAllPages('/kardex', filtrosAplicados || {});
            exportRowsToExcel({
                rows,
                columns: columnasParaExcel,
                fileName: `kardex_${(filtrosAplicados?.codigo || 'producto').replace(/[^a-zA-Z0-9_-]/g, '_')}`,
            });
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
                icon={ClipboardList}
                title="Kardex de productos"
                description="Historial de ingresos y egresos de un código, con saldo acumulado."
            />

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading} columns="md:grid-cols-4">
                <Field label="Código / SKU" required error={errorCodigo}>
                    <SearchBar
                        value={filtros.codigo}
                        onChange={(e) => {
                            setFiltros(prev => ({ ...prev, codigo: e.target.value }));
                            if (errorCodigo) setErrorCodigo('');
                        }}
                        onEnter={handleBuscar}
                        onClear={() => {
                            setFiltros(prev => ({ ...prev, codigo: '' }));
                            setErrorCodigo('');
                        }}
                        invalid={!!errorCodigo}
                        placeholder="Escribe el código y presiona Enter"
                        tooltip="Buscar producto"
                        showLupa={false}
                    />
                </Field>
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
            </FilterPanel>

            <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setMostrarColumnas(true)}>
                    <Columns3 className="w-4 h-4" />
                    Columnas
                </Button>
                <Button
                    variant="secondary"
                    onClick={handleExportar}
                    disabled={!buscado || total === 0 || exportando || columnasParaExcel.length === 0}
                >
                    <Download className="w-4 h-4" />
                    {exportando ? 'Descargando…' : 'Descargar Excel'}
                </Button>
            </div>

            <DataTable
                nowrap
                columns={columnasTabla}
                rows={kardexData}
                loading={loading}
                loadingText="Consultando movimientos..."
                emptyText={
                    buscado
                        ? (filtrosAplicados?.codigo ? `Sin movimientos para «${filtrosAplicados.codigo}»` : 'Sin movimientos para los filtros aplicados.')
                        : 'Ingresa un código / SKU y presione Consultar para ver los movimientos.'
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