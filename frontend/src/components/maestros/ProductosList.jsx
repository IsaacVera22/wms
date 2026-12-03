import { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Package, ListPlus } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { ColumnFilter } from '../ui/ColumnFilter';
import api from '../../api/axios';
import { ProductoModal } from './ProductoModal';
import { ProductoBulkModal } from './ProductoBulkModal';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';

export function ProductosList() {
    const [proveedores, setProveedores] = useState([]);
    const [proveedorFiltro, setProveedorFiltro] = useState('');
    const [modalAbierto, setModalAbierto] = useState(false);
    const [productoEditar, setProductoEditar] = useState(null);
    const [modalBulkAbierto, setModalBulkAbierto] = useState(false);

    const {
        items: productos, total, loading, pagina, setPagina,
        busqueda, setBusqueda, recargar, pageSize,
    } = usePaginatedList('/maestros/productos', {
        searchParam: 'busqueda',
        params: { proveedor_id: proveedorFiltro || undefined },
    });

    const cargarProveedores = async () => {
        try {
            const res = await api.get('/maestros/entidades?rol=proveedor&solo_activas=true');
            setProveedores(res.data);
        } catch (err) {
            console.error('Error al cargar proveedores:', err);
        }
    };

    useEffect(() => {
        Promise.resolve().then(() => cargarProveedores());
    }, []);

    const handleNuevo = () => {
        setProductoEditar(null);
        setModalAbierto(true);
    };

    const handleEditar = (producto) => {
        setProductoEditar(producto);
        setModalAbierto(true);
    };

    const columns = [
        { key: 'codigo', header: 'Codigo', render: (p) => <span className="font-medium">{p.codigo}</span> },
        { key: 'descripcion', header: 'Descripcion' },
        { key: 'proveedor', header: (
            <ColumnFilter
                label="Proveedor"
                value={proveedorFiltro}
                onChange={setProveedorFiltro}
                options={[
                    { value: '', label: 'Todos los proveedores' },
                    ...proveedores.map((p) => ({ value: String(p.id), label: p.razon_social_nombre }))
                ]}
                defaultValue=""
            />
        ), render: (p) => p.proveedor?.razon_social_nombre || '-' },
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
                            <Button onClick={() => setModalBulkAbierto(true)}>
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

            <Card className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <Input
                    icon={Search}
                    placeholder="Buscar por codigo o descripcion..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="sm:w-80"
                />
                <span className="text-sm text-muted sm:ml-auto">
                    Total registros: {total}
                </span>
            </Card>

            <DataTable
                columns={columns}
                rows={productos}
                loading={loading}
                loadingText="Cargando catalogo..."
                emptyText="No se encontraron productos registrados."
                pagination={<Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />}
            />

            <ProductoModal
                isOpen={modalAbierto}
                onClose={() => setModalAbierto(false)}
                onSave={() => recargar({ silent: true })}
                productoEditar={productoEditar}
                proveedores={proveedores}
            />

            <ProductoBulkModal
                isOpen={modalBulkAbierto}
                onClose={() => setModalBulkAbierto(false)}
                onSave={() => recargar({ silent: true })}
                proveedores={proveedores}
            />
        </div>
    );
}