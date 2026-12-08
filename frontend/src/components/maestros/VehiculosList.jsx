import { useState } from 'react';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import api from '../../api/axios';
import { Truck, Plus, Edit2, Search } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input, Select } from '../ui/Field';
import { Alert } from '../ui/Alert';
import { VehiculoModal } from './VehiculoModal';

const TIPO_CONFIG = {
    camion: { label: 'Camión', variant: 'info' },
    furgoneta: { label: 'Furgoneta', variant: 'success' },
    automovil: { label: 'Automóvil', variant: 'purple' },
    motocicleta: { label: 'Motocicleta', variant: 'warning' },
};

const opcionesTipo = [
    { value: 'todos', label: 'Todos los tipos' },
    { value: 'camion', label: 'Camión' },
    { value: 'furgoneta', label: 'Furgoneta' },
    { value: 'automovil', label: 'Automóvil' },
    { value: 'motocicleta', label: 'Motocicleta' },
];

export function VehiculosList() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [vehiculoEditar, setVehiculoEditar] = useState(null);
    const [successMsg, setSuccessMsg] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [filtroTipo, setFiltroTipo] = useState('todos');
    const [filtrosAplicados, setFiltrosAplicados] = useState(null);

    const {
        items: vehiculos, total, loading, pagina, setPagina,
        recargar, pageSize,
    } = usePaginatedList('/maestros/vehiculos', {
        params: filtrosAplicados || {},
        enabled: Boolean(filtrosAplicados),
    });

    const handleConsultar = (e) => {
        e?.preventDefault();
        setFiltrosAplicados({
            busqueda: busqueda.trim() || undefined,
            tipo: filtroTipo === 'todos' ? undefined : filtroTipo,
        });
    };

    const handleLimpiar = () => {
        setBusqueda('');
        setFiltroTipo('todos');
        setFiltrosAplicados(null);
    };

    const handleOpenModal = (vehiculo = null) => {
        setSuccessMsg('');
        setVehiculoEditar(vehiculo);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setVehiculoEditar(null);
    };

    const handleSaveVehiculo = async (formData, id) => {
        if (id) {
            await api.put(`/maestros/vehiculos/${id}`, formData);
            setSuccessMsg(`El vehículo "${formData.matricula} - ${formData.marca_modelo}" se modificó correctamente.`);
        } else {
            await api.post('/maestros/vehiculos', formData);
            setSuccessMsg(`El vehículo "${formData.matricula} - ${formData.marca_modelo}" se creó correctamente.`);
        }
        await recargar({ silent: true });
    };

    const columns = [
        {
            key: 'matricula',
            header: 'Matrícula',
            render: (v) => <span className="font-mono font-medium">{v.matricula}</span>,
        },
        { key: 'marca_modelo', header: 'Marca / modelo' },
        {
            key: 'tipo',
            header: 'Tipo',
            render: (v) => {
                const conf = TIPO_CONFIG[v.tipo?.toLowerCase()] || { label: v.tipo, variant: 'neutral' };
                return <Badge variant={conf.variant} icon={null}>{conf.label}</Badge>; 
            },
        },
        {
            key: 'acciones',
            header: 'Acciones',
            align: 'right',
            render: (v) => (
                <button
                    onClick={() => handleOpenModal(v)}
                    title="Editar vehículo"
                    aria-label="Editar vehículo"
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
                icon={Truck}
                title="Maestro de vehículos"
                description="Gestión e inventario de la flota vehicular autorizada."
                actions={
                    <Button variant="primary" onClick={() => handleOpenModal()}>
                        <Plus className="w-4 h-4" />
                        Nuevo vehículo
                    </Button>
                }
            />

            <Alert variant="success">{successMsg}</Alert>

            <Card className="p-3">
                <form onSubmit={handleConsultar} className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <Input
                        icon={Search}
                        placeholder="Buscar por matrícula o marca/modelo..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="sm:w-80"
                    />
                    <Select
                        value={filtroTipo}
                        onChange={(e) => setFiltroTipo(e.target.value)}
                        className="sm:w-56"
                        aria-label="Tipo de vehículo"
                    >
                        {opcionesTipo.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                    </Select>
                    <div className="flex items-center gap-2">
                        <Button onClick={handleLimpiar}>Limpiar</Button>
                        <Button type="submit" variant="primary" disabled={loading}>
                            <Search className="w-4 h-4" />
                            Consultar
                        </Button>
                    </div>
                    <span className="text-sm text-muted sm:ml-auto">Total registros: {total}</span>
                </form>
            </Card>

            <DataTable
                columns={columns}
                rows={vehiculos}
                loading={loading}
                loadingText="Cargando flota vehicular..."
                emptyText={
                    filtrosAplicados
                        ? "No se encontraron registros."
                        : "Presione Consultar para ver la flota vehicular."
                }
                pagination={<Pagination page={pagina} pageSize={pageSize} total={total} onPageChange={setPagina} />}
            />

            {isModalOpen && (
                <VehiculoModal
                    isOpen={isModalOpen}
                    onClose={handleCloseModal}
                    vehiculoEditar={vehiculoEditar}
                    onSave={handleSaveVehiculo}
                />
            )}
        </div>
    );
}