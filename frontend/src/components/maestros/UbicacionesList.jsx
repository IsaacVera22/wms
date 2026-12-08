import { useState, useEffect, useCallback } from 'react';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import api from '../../api/axios';
import { MapPin, Plus, Search, Edit2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { Alert } from '../ui/Alert';
import { UbicacionModal } from './UbicacionModal';

export function UbicacionesList() {
    const [busqueda, setBusqueda] = useState('');
    const [filtroRack, setFiltroRack] = useState('todos');
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);
    const [racks, setRacks] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [ubicacionEditar, setUbicacionEditar] = useState(null);
    const [successMsg, setSuccessMsg] = useState('');

    const {
        items: ubicaciones, total, loading, pagina, setPagina,
        recargar, pageSize,
    } = usePaginatedList('/maestros/ubicaciones', {
        params: filtrosAplicados || {},
        enabled: Boolean(filtrosAplicados),
    });

    const handleConsultar = (e) => {
        e?.preventDefault();
        setFiltrosAplicados({
            q: busqueda.trim() || undefined,
            rack: filtroRack === 'todos' ? undefined : filtroRack,
        });
    };

    const handleLimpiar = () => {
        setBusqueda('');
        setFiltroRack('todos');
        setFiltrosAplicados(null);
    };

    const cargarRacks = useCallback(async () => {
        try {
            const res = await api.get('/maestros/ubicaciones/racks');
            setRacks(res.data);
        } catch (err) {
            console.error('Error al cargar racks:', err);
        }
    }, []);

    useEffect(() => {
        Promise.resolve().then(() => cargarRacks());
    }, [cargarRacks]);

    const handleOpenModal = (ub = null) => {
        setSuccessMsg('');
        setUbicacionEditar(ub);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setUbicacionEditar(null);
    };

    const handleSaveUbicacion = async (formData, id) => {
        const codigo = `${formData.rack}-${formData.modulo}-${formData.nivel}`;
        if (id) {
            await api.put(`/maestros/ubicaciones/${id}`, formData);
            setSuccessMsg(`La ubicación "${codigo}" se modificó correctamente.`);
        } else {
            await api.post('/maestros/ubicaciones', formData);
            setSuccessMsg(`La ubicación "${codigo}" se creó correctamente.`);
        }
        await Promise.all([recargar({ silent: true }), cargarRacks()]);
    };

    const columns = [
        {
            key: 'codigo',
            header: 'Codigo de ubicacion',
            render: (ub) => (
                <span className="font-mono font-medium text-primary-text">
                    {ub.codigo_ubicacion || `${ub.rack}-${ub.modulo}-${ub.nivel}`}
                </span>
            ),
        },
        { key: 'rack', header: 'Rack' },
        { key: 'modulo', header: 'Modulo', align: 'center' },
        { key: 'nivel', header: 'Nivel', align: 'center' },
        {
            key: 'acciones',
            header: 'Acciones',
            align: 'right',
            render: (ub) => (
                <button
                    onClick={() => handleOpenModal(ub)}
                    title="Editar ubicación"
                    aria-label="Editar ubicación"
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
                icon={MapPin}
                title="Layout de ubicaciones"
                description="Administracion de posiciones fisicas del deposito y estanterias."
                actions={
                    <Button variant="primary" onClick={() => handleOpenModal()}>
                        <Plus className="w-4 h-4" />
                        Nueva ubicacion
                    </Button>
                }
            />

            <Alert variant="success">{successMsg}</Alert>

            <Card className="p-3">
                <form onSubmit={handleConsultar} className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <Input
                        icon={Search}
                        placeholder="Buscar por codigo..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="sm:w-72"
                    />
                    <Select
                        value={filtroRack}
                        onChange={(e) => setFiltroRack(e.target.value)}
                        className="sm:w-52"
                        aria-label="Rack"
                    >
                        <option value="todos">Todos los racks</option>
                        {racks.map((r) => (
                            <option key={r} value={r}>Rack {r}</option>
                        ))}
                    </Select>
                    <div className="flex items-center gap-2">
                        <Button onClick={handleLimpiar}>Limpiar</Button>
                        <Button type="submit" variant="primary" disabled={loading}>
                            <Search className="w-4 h-4" />
                            Consultar
                        </Button>
                    </div>
                    <span className="text-sm text-muted sm:ml-auto">
                        Total posiciones: {total}
                    </span>
                </form>
            </Card>

            <DataTable
                columns={columns}
                rows={ubicaciones}
                loading={loading}
                loadingText="Cargando posiciones de deposito..."
                emptyText={
                    filtrosAplicados
                        ? "No se encontraron ubicaciones registradas."
                        : "Presione Consultar para ver las ubicaciones."
                }
                pagination={<Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />}
            />

            {isModalOpen && (
                <UbicacionModal
                    isOpen={isModalOpen}
                    onClose={handleCloseModal}
                    onSave={handleSaveUbicacion}
                    ubicacionEditar={ubicacionEditar}
                />
            )}
        </div>
    );
}