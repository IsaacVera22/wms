import React, { useState, useEffect, useCallback } from 'react';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import api from '../../api/axios';
import { MapPin, Plus, Search, ShieldAlert, Edit2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input, Select } from '../ui/Field';
import { UbicacionModal } from './UbicacionModal';

export function UbicacionesList() {
    const [filtroRack, setFiltroRack] = useState('todos');
    const [racks, setRacks] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [ubicacionEditar, setUbicacionEditar] = useState(null);

    const {
        items: ubicaciones, total, loading, pagina, setPagina,
        busqueda, setBusqueda, recargar, pageSize,
    } = usePaginatedList('/maestros/ubicaciones', {
        params: { rack: filtroRack === 'todos' ? undefined : filtroRack },
    });

    const cargarRacks = useCallback(async () => {
        try {
            const res = await api.get('/maestros/ubicaciones/racks');
            setRacks(res.data);
        } catch (err) {
            console.error('Error al cargar racks:', err);
        }
    }, []);

    useEffect(() => {
        cargarRacks();
    }, [cargarRacks]);

    const handleOpenModal = (ub = null) => {
        setUbicacionEditar(ub);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setUbicacionEditar(null);
    };

    const handleSaveUbicacion = async (formData, id) => {
        if (id) {
            await api.put(`/maestros/ubicaciones/${id}`, formData);
        } else {
            await api.post('/maestros/ubicaciones', formData);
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
            key: 'peso',
            header: 'Cap. peso (kg)',
            align: 'right',
            render: (ub) =>
                Number(ub.capacidad_peso_kg).toLocaleString('es-PY', { minimumFractionDigits: 2 }),
        },
        {
            key: 'volumen',
            header: 'Cap. volumen (m3)',
            align: 'right',
            render: (ub) => Number(ub.capacidad_volumen_m3).toFixed(6),
        },
        {
            key: 'tipo',
            header: 'Tipo',
            align: 'center',
            render: (ub) =>
                ub.es_cuarentena ? (
                    <Badge variant="warning" icon={ShieldAlert}>Cuarentena</Badge>
                ) : (
                    <Badge variant="success">Estandar</Badge>
                ),
        },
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
                description="Administracion de posiciones fisicas del deposito, estanterias y capacidades."
                actions={
                        <Button variant="primary" onClick={() => handleOpenModal()}>
                            <Plus className="w-4 h-4" />
                            Nueva ubicacion
                        </Button>
                        }
            />

            <Card className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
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
                    className="sm:w-48"
                >
                    <option value="todos">Todos los racks</option>
                    {racks.map((r) => (
                        <option key={r} value={r}>Rack {r}</option>
                    ))}
                </Select>
                <span className="text-xs text-muted sm:ml-auto">
                    Total posiciones: {total}
                </span>
            </Card>

            <DataTable
                columns={columns}
                rows={ubicaciones}
                loading={loading}
                loadingText="Cargando posiciones de deposito..."
                emptyText="No se encontraron ubicaciones registradas."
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