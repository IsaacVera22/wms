import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Edit2, Package, ListPlus } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { Combobox } from '../ui/Combobox';
import { Alert } from '../ui/Alert';
import api from '../../api/axios';
import { ProductoModal } from './ProductoModal';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import { formatVolume, formatWeight } from '../../utils/format';

export function ProductosList() {
    const navigate = useNavigate();
    const [proveedores, setProveedores] = useState([]);
    const [proveedorFiltro, setProveedorFiltro] = useState('');
    const [modalAbierto, setModalAbierto] = useState(false);
    const [productoEditar, setProductoEditar] = useState(null);
    const [successMsg, setSuccessMsg] = useState('');

    const {
        items: productos, total, loading, error, pagina, setPagina,
        busqueda, setBusqueda, buscarAhora, recargar, pageSize,
    } = usePaginatedList('/maestros/productos', {
        params: {
            proveedor_id: proveedorFiltro || undefined,
        },
        searchParam: 'busqueda',
        minSearchLength: 2,
    });

    const hayFiltros = busqueda.trim() !== '' || proveedorFiltro !== '';

    const cargarProveedores = async () => {
        try {
            const res = await api.get('/maestros/entidades', {
                params: { rol: 'proveedor', solo_activas: false },
            });
            setProveedores(Array.isArray(res.data) ? res.data : (res.data.items || []));
        } catch (err) {
            console.error('Error al cargar proveedores:', err);
        }
    };

    useEffect(() => {
        Promise.resolve().then(() => cargarProveedores());
    }, []);

    const handleLimpiar = () => {
        setBusqueda('');
        setProveedorFiltro('');
    };

    const handleNuevo = () => {
        setSuccessMsg('');
        setProductoEditar(null);
        setModalAbierto(true);
    };

    const handleEditar = (producto) => {
        setSuccessMsg('');
        setProductoEditar(producto);
        setModalAbierto(true);
    };

    const handleSave = async (payload, esEdicion) => {
        setSuccessMsg(
            esEdicion
                ? `El producto "${payload.codigo} - ${payload.descripcion}" se modificó correctamente.`
                : `El producto "${payload.codigo} - ${payload.descripcion}" se creó correctamente.`
        );
        await recargar({ silent: true });
    };

    const handleBuscarEnter = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            buscarAhora();
        }
    };

    const columns = [
        { key: 'codigo', header: 'Código', render: (p) => <span className="font-medium">{p.codigo}</span> },
        { key: 'descripcion', header: 'Descripción' },
        { key: 'proveedor', header: 'Proveedor', render: (p) => p.proveedor?.razon_social_nombre || '-' },
        { key: 'dimensiones', header: 'Dimensiones', align: 'center', render: (p) => `${p.alto_cm} x ${p.largo_cm} x ${p.ancho_cm} cm` },
        { key: 'volumen', header: 'Volumen', align: 'right', render: (p) => `${formatVolume(p.volumen_m3)} m³` },
        { key: 'peso', header: 'Peso', align: 'right', render: (p) => `${formatWeight(p.peso_kg)} kg` },
        { key: 'acciones', header: 'Acciones', align: 'right',
            render: (p) => (
                <button
                    onClick={() => handleEditar(p)}
                    title="Editar producto"
                    aria-label="Editar producto"
                    className="p-1.5 text-muted hover:text-primary-text hover:bg-surface-alt rounded-control transition-colors"
                >
                    <Edit2 className="w-4 h-4" />
                </button>
            ),
        },
    ];

    return (
        <div className="space-y-4">
            <PageHeader
                icon={Package}
                title="Catálogo de productos"
                description="Administración de dimensiones y pesos del catálogo del depósito."
                actions={
                    <div className="flex items-center gap-2">
                        <Button onClick={() => navigate('/maestros/productos/carga-masiva')}>
                            <ListPlus className="w-4 h-4" />
                            Carga masiva
                        </Button>
                        <Button variant="primary" onClick={handleNuevo}>
                            <Plus className="w-4 h-4" />
                            Nuevo producto
                        </Button>
                    </div>
                }
            />

            <Alert variant="success">{successMsg}</Alert>

            <Card className="p-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <Input
                        icon={Search}
                        placeholder="Buscar por código o descripción..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        onKeyDown={handleBuscarEnter}
                        className="sm:w-80"
                    />
                    <Combobox
                        name="proveedor_id"
                        value={proveedorFiltro}
                        onChange={(e) => setProveedorFiltro(e.target.value)}
                        placeholder="Buscar proveedor por nombre"
                        options={[
                            { value: '', label: 'Todos los proveedores' },
                            ...proveedores.map((p) => ({ value: String(p.id), label: p.razon_social_nombre })),
                        ]}
                        className="sm:w-72"
                    />
                    {hayFiltros && (
                        <Button onClick={handleLimpiar}>Limpiar</Button>
                    )}
                </div>
            </Card>

            <DataTable
                columns={columns}
                rows={productos}
                loading={loading}
                loadingText="Cargando catálogo..."
                error={error}
                onRetry={recargar}
                errorText="No se pudo cargar el catálogo."
                emptyText={
                    hayFiltros
                        ? "No se encontraron productos con los filtros aplicados."
                        : "No hay productos registrados."
                }
                pagination={
                    <Pagination
                        page={pagina}
                        pageSize={pageSize}
                        total={total}
                        onPageChange={setPagina}
                        totalLabel="Total registros"
                    />
                }
            />

            <ProductoModal
                key={`${productoEditar?.id ?? 'nuevo'}-${modalAbierto}`}
                isOpen={modalAbierto}
                onClose={() => setModalAbierto(false)}
                onSave={handleSave}
                productoEditar={productoEditar}
                proveedores={proveedores}
            />
        </div>
    );
}
