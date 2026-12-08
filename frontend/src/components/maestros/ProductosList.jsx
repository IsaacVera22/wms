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

export function ProductosList() {
    const navigate = useNavigate();
    const [proveedores, setProveedores] = useState([]);
    const [busqueda, setBusqueda] = useState('');
    const [proveedorFiltro, setProveedorFiltro] = useState('');
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [productoEditar, setProductoEditar] = useState(null);
    const [successMsg, setSuccessMsg] = useState('');

    const {
        items: productos, total, loading, pagina, setPagina,
        recargar, pageSize,
    } = usePaginatedList('/maestros/productos', {
        params: filtrosAplicados || {},
        enabled: Boolean(filtrosAplicados),
    });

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

    const handleConsultar = (e) => {
        e?.preventDefault();
        setFiltrosAplicados({
            busqueda: busqueda.trim() || undefined,
            proveedor_id: proveedorFiltro || undefined,
        });
    };

    const handleLimpiar = () => {
        setBusqueda('');
        setProveedorFiltro('');
        setFiltrosAplicados(null);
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

    const columns = [
        { key: 'codigo', header: 'Codigo', render: (p) => <span className="font-medium">{p.codigo}</span> },
        { key: 'descripcion', header: 'Descripcion' },
        { key: 'proveedor', header: 'Proveedor', render: (p) => p.proveedor?.razon_social_nombre || '-' },
        { key: 'dimensiones', header: 'Dimensiones', align: 'center', render: (p) => `${p.alto_cm} x ${p.largo_cm} x ${p.ancho_cm}` },
        { key: 'volumen', header: 'Volumen', align: 'center', render: (p) => `${Number(p.volumen_m3).toFixed(6)} m3` },
        { key: 'peso', header: 'Peso', align: 'center', render: (p) => `${p.peso_kg} kg` },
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
                title="Catalogo de productos"
                description="Administración de dimensiones y pesos del catálogo del almacén."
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
                <form onSubmit={handleConsultar} className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <Input
                        icon={Search}
                        placeholder="Buscar por codigo o descripcion..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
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
                    <div className="flex items-center gap-2">
                        <Button onClick={handleLimpiar}>Limpiar</Button>
                        <Button type="submit" variant="primary" disabled={loading}>
                            <Search className="w-4 h-4" />
                            Consultar
                        </Button>
                    </div>
                    <span className="text-sm text-muted sm:ml-auto">
                        Total registros: {total}
                    </span>
                </form>
            </Card>

            <DataTable
                columns={columns}
                rows={productos}
                loading={loading}
                loadingText="Cargando catalogo..."
                emptyText={
                    filtrosAplicados
                        ? "No se encontraron productos registrados."
                        : "Presione Consultar para ver el catalogo."
                }
                pagination={<Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />}
            />

            <ProductoModal
                isOpen={modalAbierto}
                onClose={() => setModalAbierto(false)}
                onSave={handleSave}
                productoEditar={productoEditar}
                proveedores={proveedores}
            />
        </div>
    );
}