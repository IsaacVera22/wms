import { useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import api from '../api/axios';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { PageHeader } from '../components/ui/PageHeader';
import { FilterPanel } from '../components/ui/FilterPanel';
import { Badge } from '../components/ui/Badge';
import { DataTable } from '../components/ui/DataTable';
import { Field, Input } from '../components/ui/Field';
import { Pagination } from '../components/ui/Pagination';
import BuscadorProductoModal from '../components/ui/BuscadorProductoModal';

const FILTROS_INICIALES = {
    codigo: '',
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

export default function Kardex() {
    const [buscado, setBuscado] = useState(false);
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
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

    const ejecutarBusqueda = (codigo) => {
        const nuevo = { ...filtros, codigo: codigo ?? filtros.codigo };
        setFiltros(nuevo);
        if (!nuevo.codigo.trim()) return;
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
        enabled: Boolean(filtrosAplicados?.codigo),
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
    };

    return (
        <div className="space-y-4 pb-12">
            <PageHeader
                icon={ClipboardList}
                title="Kardex de productos"
                description="Historial de ingresos y egresos de un código, con saldo acumulado."
            />

            <FilterPanel onSubmit={handleBuscar} onClear={handleLimpiar} loading={loading} columns="md:grid-cols-3">
                <Field label="Código / SKU" required>
                    <div className="flex gap-2">
                        <Input
                            placeholder="Ej: PROD-01"
                            required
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
                <Field label="Fecha desde"><Input type="date" {...prop('fecha_desde')} /></Field>
                <Field label="Fecha hasta"><Input type="date" {...prop('fecha_hasta')} /></Field>
            </FilterPanel>

            <DataTable
                nowrap
                columns={columns}
                rows={kardexData}
                loading={loading}
                loadingText="Consultando movimientos..."
                emptyText={
                    buscado
                        ? 'No se encontraron movimientos para el código y las fechas indicadas.'
                        : 'Ingrese un código y presione Consultar para ver sus movimientos.'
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
                    setIsModalOpen(false);
                    ejecutarBusqueda(producto.codigo);
                }}
            />
        </div>
    );
}