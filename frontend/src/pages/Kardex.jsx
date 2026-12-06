import { useState, useEffect } from 'react';
import { ClipboardList } from 'lucide-react';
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

export default function Kardex() {
    const [buscado, setBuscado] = useState(false);
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [filtros, setFiltros] = useState(FILTROS_INICIALES);
    const [proveedores, setProveedores] = useState([]);
    const [errorCodigo, setErrorCodigo] = useState('');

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

            <DataTable
                nowrap
                columns={columns}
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
        </div>
    );
}