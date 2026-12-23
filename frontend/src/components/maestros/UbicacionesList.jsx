import { useState, useEffect, useCallback } from 'react';
import { usePaginatedList } from '../../hooks/usePaginatedList';
import { Pagination } from '../ui/Pagination';
import api from '../../api/axios';
import { MapPin, Plus, Search, Edit2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { DataTable } from '../ui/DataTable';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { Alert } from '../ui/Alert';
import { UbicacionModal } from './UbicacionModal';
import { formatVolume, formatWeight } from '../../utils/format';

const SIN_FILTRO = 'todos';

export function UbicacionesList() {
    const [filtroRack, setFiltroRack] = useState(SIN_FILTRO);
    const [filtroModulo, setFiltroModulo] = useState(SIN_FILTRO);
    const [filtroNivel, setFiltroNivel] = useState(SIN_FILTRO);
    const [opciones, setOpciones] = useState({ racks: [], modulos: [], niveles: [] });
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [ubicacionEditar, setUbicacionEditar] = useState(null);
    const [successMsg, setSuccessMsg] = useState('');

    const {
        items: ubicaciones, total, loading, error, pagina, setPagina,
        busqueda, setBusqueda, recargar, pageSize,
    } = usePaginatedList('/maestros/ubicaciones', {
        params: {
            rack: filtroRack === SIN_FILTRO ? undefined : filtroRack,
            modulo: filtroModulo === SIN_FILTRO ? undefined : filtroModulo,
            nivel: filtroNivel === SIN_FILTRO ? undefined : filtroNivel,
        },
    });

    const hayFiltros =
        busqueda.trim() !== '' ||
        filtroRack !== SIN_FILTRO ||
        filtroModulo !== SIN_FILTRO ||
        filtroNivel !== SIN_FILTRO;

    const handleLimpiar = () => {
        setBusqueda('');
        setFiltroRack(SIN_FILTRO);
        setFiltroModulo(SIN_FILTRO);
        setFiltroNivel(SIN_FILTRO);
    };

    const cargarFiltros = useCallback(async () => {
        try {
            const res = await api.get('/maestros/ubicaciones/filtros');
            setOpciones({
                racks: res.data.racks || [],
                modulos: res.data.modulos || [],
                niveles: res.data.niveles || [],
            });
        } catch (err) {
            console.error('Error al cargar filtros de ubicaciones:', err);
        }
    }, []);

    useEffect(() => {
        Promise.resolve().then(() => cargarFiltros());
    }, [cargarFiltros]);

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
        await Promise.all([recargar({ silent: true }), cargarFiltros()]);
    };

    const columns = [
        {
            key: 'codigo',
            header: 'Código de ubicación',
            render: (ub) => (
                <span className="inline-flex items-center gap-2">
                    <span className="font-mono font-medium text-primary-text">
                        {ub.codigo_ubicacion || `${ub.rack}-${ub.modulo}-${ub.nivel}`}
                    </span>
                    {ub.es_cuarentena && <Badge variant="warning">Cuarentena</Badge>}
                </span>
            ),
        },
        { key: 'rack', header: 'Rack' },
        { key: 'modulo', header: 'Módulo', align: 'center' },
        { key: 'nivel', header: 'Nivel', align: 'center' },
        {
            key: 'capacidad_m3',
            header: 'Capacidad (m³)',
            align: 'right',
            render: (ub) => <span className="tabular-nums">{formatVolume(ub.capacidad_m3)}</span>,
        },
        {
            key: 'capacidad_kg',
            header: 'Capacidad (kg)',
            align: 'right',
            render: (ub) => <span className="tabular-nums">{formatWeight(ub.capacidad_kg)}</span>,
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
                description="Administración de posiciones físicas del depósito y estanterías."
                actions={
                    <Button variant="primary" onClick={() => handleOpenModal()}>
                        <Plus className="w-4 h-4" />
                        Nueva ubicación
                    </Button>
                }
            />

            <Alert variant="success">{successMsg}</Alert>

            <Card className="p-3">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
                    <Input
                        icon={Search}
                        placeholder="Buscar por código de ubicación..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="sm:w-72"
                    />
                    <Select
                        value={filtroRack}
                        onChange={(e) => setFiltroRack(e.target.value)}
                        className="sm:w-48"
                        aria-label="Rack"
                    >
                        <option value={SIN_FILTRO}>Todos los racks</option>
                        {opciones.racks.map((r) => (
                            <option key={r} value={r}>Rack {r}</option>
                        ))}
                    </Select>
                    <Select
                        value={filtroModulo}
                        onChange={(e) => setFiltroModulo(e.target.value)}
                        className="sm:w-56"
                        aria-label="Módulo"
                    >
                        <option value={SIN_FILTRO}>Todos los módulos</option>
                        {opciones.modulos.map((m) => (
                            <option key={m} value={m}>Módulo {m}</option>
                        ))}
                    </Select>
                    <Select
                        value={filtroNivel}
                        onChange={(e) => setFiltroNivel(e.target.value)}
                        className="sm:w-52"
                        aria-label="Nivel"
                    >
                        <option value={SIN_FILTRO}>Todos los niveles</option>
                        {opciones.niveles.map((n) => (
                            <option key={n} value={n}>Nivel {n}</option>
                        ))}
                    </Select>
                    {hayFiltros && (
                        <Button onClick={handleLimpiar}>Limpiar</Button>
                    )}
                </div>
            </Card>

            <DataTable
                columns={columns}
                rows={ubicaciones}
                loading={loading}
                loadingText="Cargando posiciones de depósito..."
                error={error}
                onRetry={recargar}
                errorText="No se pudieron cargar las ubicaciones."
                emptyText={
                    hayFiltros
                        ? "No se encontraron ubicaciones con los filtros aplicados."
                        : "No hay ubicaciones registradas."
                }
                pagination={
                    <Pagination
                        page={pagina}
                        pageSize={pageSize}
                        total={total}
                        onPageChange={setPagina}
                        totalLabel="Total posiciones"
                    />
                }
            />

            {isModalOpen && (
                <UbicacionModal
                    key={ubicacionEditar?.id ?? `nueva-${isModalOpen}`}
                    isOpen={isModalOpen}
                    onClose={handleCloseModal}
                    onSave={handleSaveUbicacion}
                    ubicacionEditar={ubicacionEditar}
                />
            )}
        </div>
    );
}
