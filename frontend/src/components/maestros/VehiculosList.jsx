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
import { Input } from '../ui/Field';
import { VehiculoModal } from './VehiculoModal';

const TIPO_CONFIG = {
    camion: { label: 'Camión', variant: 'info' },
    furgoneta: { label: 'Furgoneta', variant: 'success' },
    automovil: { label: 'Automóvil', variant: 'purple' },
    motocicleta: { label: 'Motocicleta', variant: 'warning' },
};

export function VehiculosList() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [vehiculoEditar, setVehiculoEditar] = useState(null);

    const {
        items: vehiculos, total, loading, pagina, setPagina,
        busqueda, setBusqueda, recargar, pageSize,
    } = usePaginatedList('/maestros/vehiculos');

    const handleOpenModal = (vehiculo = null) => {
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
        } else {
            await api.post('/maestros/vehiculos', formData);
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
                return <Badge variant={conf.variant}>{conf.label}</Badge>;
            },
        },
        {
            key: 'peso',
            header: 'Cap. peso (kg)',
            align: 'right',
            render: (v) => (v.capacidad_peso_kg ? `${v.capacidad_peso_kg} kg` : '-'),
        },
        {
            key: 'volumen',
            header: 'Cap. vol. (m³)',
            align: 'right',
            render: (v) => (v.capacidad_volumen_m3 ? `${v.capacidad_volumen_m3} m³` : '-'),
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

            <Card className="p-3 flex items-center justify-between gap-3">
                <Input
                    icon={Search}
                    placeholder="Buscar por matrícula, marca o tipo..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="max-w-sm w-full"
                />
                <span className="text-xs text-muted">Total registros: {total}</span>
            </Card>

            <DataTable
                columns={columns}
                rows={vehiculos}
                loading={loading}
                loadingText="Cargando flota vehicular..."
                emptyText="No se encontraron registros."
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