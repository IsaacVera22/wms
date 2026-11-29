import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Save, RefreshCw, ListFilter, Plus, CheckCircle, Truck, Clock, Pencil, Trash2, Search } from 'lucide-react';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { Pagination } from '../components/ui/Pagination';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { DataTable } from '../components/ui/DataTable';
import { Input } from '../components/ui/Field';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import api from '../api/axios';
import EgresoHeaderForm from '../components/egresos/EgresoHeaderForm';
import EgresoItemsTable from '../components/egresos/EgresoItemsTable';
import { ValidarPreparacionModal } from '../components/egresos/ValidarPreparacionModal';

const STATUS_CONFIG = {
    pendiente: { label: 'Pendiente', variant: 'danger' },
    procesado: { label: 'Procesado', variant: 'info' },
    entregado: { label: 'Entregado', variant: 'success' },
};

const OPCIONES_STATUS = [
    { value: 'todos', label: 'Todos' },
    { value: 'pendiente', label: 'Pendiente' },
    { value: 'procesado', label: 'Procesado' },
    { value: 'entregado', label: 'Entregado' },
];

const FORM_VACIO = {
    consignatario_id: '',
    empresa_transporte_id: '',
    chofer_id: '',
    vehiculo_id: '',
    nro_factura: '',
    nro_remision: '',
    fecha_despacho_requerida: ''
};

export default function Egresos() {
    const [vista, setVista] = useState('lista');
    const [filtroStatus, setFiltroStatus] = useState('todos');

    const {
        items: pedidos,
        total,
        loading,
        pagina,
        setPagina,
        pageSize,
        busqueda,
        setBusqueda,
        recargar,
    } = usePaginatedList('/egresos', {
        params: { status: filtroStatus === 'todos' ? undefined : filtroStatus },
    });

    const entregasHoy = usePaginatedList('/egresos', { params: { entregas_hoy: true } });
    const hoy = new Date().toLocaleDateString('es-ES');

    const [entidades, setEntidades] = useState([]);
    const [vehiculos, setVehiculos] = useState([]);
    const [productos, setProductos] = useState([]);

    const [pedidoAValidar, setPedidoAValidar] = useState(null);

    const [formData, setFormData] = useState(FORM_VACIO);
    const [pedidoEditando, setPedidoEditando] = useState(null);

    const [detalles, setDetalles] = useState([]);

    const cargarMaestros = async () => {
        try {
            const [resEnt, resVeh, resProd] = await Promise.all([
                api.get('/maestros/entidades', { params: { solo_activas: true, page_size: 20 } }),
                api.get('/maestros/vehiculos', { params: { page_size: 20 } }),
                api.get('/maestros/productos', { params: { page_size: 20 } })
            ]);
            setEntidades(resEnt.data.items || []);
            setVehiculos(resVeh.data.items || []);
            setProductos(resProd.data.items || []);
        } catch (err) {
            console.error("Error al cargar maestros:", err);
        }
    };

    useEffect(() => {
        Promise.resolve().then(() => cargarMaestros());
    }, []);

    const vehiculoSeleccionado = vehiculos.find(v => v.id === Number(formData.vehiculo_id));

    const mensajeError = (err, porDefecto) => {
        const detail = err.response?.data?.detail;
        if (typeof detail === 'string') return detail;
        if (Array.isArray(detail)) return detail.map(d => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join('\n');
        return porDefecto;
    };

    const handleHeaderChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const resetForm = () => {
        setFormData(FORM_VACIO);
        setDetalles([]);
        setPedidoEditando(null);
    };

    const handleEditar = (p) => {
        setFormData({
            consignatario_id: p.consignatario_id ?? '',
            empresa_transporte_id: p.empresa_transporte_id ?? '',
            chofer_id: p.chofer_id ?? '',
            vehiculo_id: p.vehiculo_id ?? '',
            nro_factura: p.nro_factura,
            nro_remision: p.nro_remision,
            fecha_despacho_requerida: p.fecha_despacho_requerida
        });
        setDetalles(p.detalles.map(d => ({
            producto_id: d.producto_id,
            codigo: d.producto?.codigo,
            descripcion: d.producto?.descripcion,
            cantidad: d.cantidad,
            volumen_total_m3: d.volumen_total_m3,
            peso_total_kg: d.peso_total_kg
        })));
        setPedidoEditando(p);
        setVista('crear');
    };

    const handleEliminar = async (id) => {
        if (!window.confirm(`Eliminar el pedido #${id}?`)) return;
        try {
            await api.delete(`/egresos/${id}`);
            alert("Pedido eliminado");
            recargar();
        } catch (err) {
            alert(mensajeError(err, "Error al eliminar el pedido."));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (detalles.length === 0) {
            alert("Debes agregar al menos un producto al detalle del egreso.");
            return;
        }

        if (formData.vehiculo_id) {
            const vehiculoSel = vehiculos.find(v => v.id === Number(formData.vehiculo_id));

            if (vehiculoSel) {
                const granTotalM3 = detalles.reduce((acc, curr) => acc + curr.volumen_total_m3, 0);
                const granTotalKg = detalles.reduce((acc, curr) => acc + curr.peso_total_kg, 0);

                if (vehiculoSel.capacidad_peso_kg && granTotalKg > vehiculoSel.capacidad_peso_kg) {
                    alert(`Error: El peso total (${granTotalKg.toFixed(2)} kg) supera la capacidad del vehiculo (${vehiculoSel.capacidad_peso_kg} kg).`);
                    return;
                }
                
                if (vehiculoSel.capacidad_volumen_m3 && granTotalM3 > vehiculoSel.capacidad_volumen_m3) {
                    alert(`Error: El volumen total (${granTotalM3.toFixed(6)} m3) supera la capacidad del vehiculo (${vehiculoSel.capacidad_volumen_m3} m3).`);
                    return;
                }
            }
        }

        const payload = {
            ...formData,
            consignatario_id: Number(formData.consignatario_id),
            empresa_transporte_id: formData.empresa_transporte_id ? Number(formData.empresa_transporte_id) : null,
            chofer_id: formData.chofer_id ? Number(formData.chofer_id) : null,
            vehiculo_id: formData.vehiculo_id ? Number(formData.vehiculo_id): null,
            detalles: detalles.map(d => ({
                producto_id: d.producto_id,
                cantidad: d.cantidad
            }))
        };

        try {
            if (pedidoEditando) {
                await api.put(`/egresos/${pedidoEditando.id}`, payload);
                alert("Pedido actualizado con exito!");
            } else {
                await api.post('/egresos', payload);
                alert("Pedido de egreso registrado con exito!");
            }
            resetForm();
            setVista('lista');
            recargar({ silent: true });
        } catch (err) {
            console.error(err);
            alert(mensajeError(err, "Error al guardar el pedido de egreso."));
        }
    };

    // Cambio de estado: Pendiente a Procesado (validando cantidades)
    const handleConfirmarProcesado = async (pedidoId, detallesPreparados) => {
        try {
            await api.patch(`/egresos/${pedidoId}/status`, {
                nuevo_status: 'procesado',
                detalles_preparados: detallesPreparados
            });
            alert("Pedido marcado como PROCESADO con exito.");
            recargar({ silent: true });
        } catch (err) {
            alert(mensajeError(err, "Error al procesar el pedido."));
        }
    };

    // Cambio de estado: Procesado a Entregado
    const handleMarcarEntregado = async (pedidoId) => {
        if (!window.confirm("Confirmar entrega al chofer/transportista? Esta accion finalizara el egreso.")) return;
        try {
            await api.patch(`/egresos/${pedidoId}/status`, {
                nuevo_status: 'entregado'
            });
            alert("Pedido entregado correctamente.");
            recargar({ silent: true });
            entregasHoy.recargar({ silent: true });
        } catch (err) {
            alert(mensajeError(err, "Error al entregar el pedido."));
        }
    };

    const columns = [
        { key: 'id', header: '# Reg.', render: (p) => <span className="font-medium">#{p.id}</span> },
        { key: 'consignatario', header: 'Consignatario', render: (p) => p.consignatario?.razon_social_nombre || '-' },
        {
            key: 'docs',
            header: 'Factura / remisión',
            render: (p) => (
                <div className="font-mono">
                    <div>F: {p.nro_factura}</div>
                    <div className="text-xs text-muted">R: {p.nro_remision}</div>
                </div>
            ),
        },
        {
            key: 'transporte',
            header: 'Chofer / vehículo',
            render: (p) => (
                <div>
                    <div>{p.chofer?.razon_social_nombre || 'No asignado'}</div>
                    <div className="text-xs font-mono text-muted">{p.vehiculo?.matricula || '-'}</div>
                </div>
            ),
        },
        { key: 'fecha', header: 'Fecha despacho', align: 'center', render: (p) => p.fecha_despacho_requerida },
        {
            key: 'status',
            header: 'Estado',
            align: 'center',
            render: (p) => {
                // Si llegara un estado desconocido, se muestra en gris con su texto
                const st = STATUS_CONFIG[p.status] || { label: p.status, variant: 'neutral' };
                return <Badge variant={st.variant}>{st.label}</Badge>;
            },
        },
        {
            key: 'acciones',
            header: 'Acciones',
            align: 'right',
            // Según el estado del pedido se muestran acciones distintas
            render: (p) => (
                <div className="flex items-center justify-end gap-1">
                    {p.status === 'pendiente' && (
                        <>
                            {/* Editar y eliminar son íconos discretos; la acción que avanza el estado es el botón azul */}
                            <button
                                onClick={() => handleEditar(p)}
                                title="Editar pedido"
                                aria-label="Editar pedido"
                                className="p-1.5 text-muted hover:text-primary-text hover:bg-surface-alt rounded-control transition-colors"
                            >
                                <Pencil className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => handleEliminar(p.id)}
                                title="Eliminar pedido"
                                aria-label="Eliminar pedido"
                                className="p-1.5 text-muted hover:text-danger hover:bg-danger-light rounded-control transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                            <Button size="sm" variant="warning" onClick={() => setPedidoAValidar(p)}>
                                <Clock className="w-3 h-3" />
                                Procesar
                            </Button>
                        </>
                    )}

                    {p.status === 'procesado' && (
                        <Button size="sm" variant="primary" onClick={() => handleMarcarEntregado(p.id)}>
                            <Truck className="w-3 h-3" />
                            Confirmar entrega
                        </Button>
                    )}

                    {p.status === 'entregado' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-traffic-green rounded-control">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Entregado
                        </span>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-4 pb-12">
            <PageHeader
                icon={LogOut}
                title="Despacho de mercadería (pedidos de egreso)"
                description="Gestión, consulta y cambio de estado de pedidos outbound."
                actions={
                    <div className="flex items-center gap-2">
                        {vista === 'lista' ? (
                            <Button variant="primary" onClick={() => { resetForm(); setVista('crear'); }}>
                                <Plus className="w-4 h-4" />
                                Nuevo pedido
                            </Button>
                        ) : (
                            <>
                                <Button onClick={() => { resetForm(); setVista('lista'); }}>
                                    <ListFilter className="w-4 h-4" />
                                    Ver listado
                                </Button>
                                {/* form="egreso-form" conecta este botón con el formulario de abajo, aunque esté fuera de él */}
                                <Button type="submit" form="egreso-form" variant="primary" disabled={loading}>
                                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    {pedidoEditando ? `Actualizar pedido #${pedidoEditando.id}` : 'Guardar pedido'}
                                </Button>
                            </>
                        )}
                    </div>
                }
            />

            {vista === 'crear' ? (
                <form id="egreso-form" onSubmit={handleSubmit} className="space-y-4">
                    <EgresoHeaderForm
                        formData={formData}
                        onChange={handleHeaderChange}
                        entidades={entidades}
                        vehiculos={vehiculos}
                    />

                    <EgresoItemsTable
                        productos={productos}
                        detalles={detalles}
                        setDetalles={setDetalles}
                        vehiculoSeleccionado={vehiculoSeleccionado}
                    />
                </form>
            ) : (
                <>
                    <Card className="p-3 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h2 className="flex items-center gap-2 text-sm font-semibold text-success">
                                    <CheckCircle className="w-4 h-4" />
                                    Entregas completadas · {hoy}
                                </h2>
                                <p className="text-xs text-muted">
                                    Entregas del día. Consulta por fecha:{' '}
                                    <Link to="/reportes/egresos" className="text-primary-text underline">
                                        Reporte de egresos
                                    </Link>.
                                </p>
                            </div>
                            <span className="text-xs text-muted">Total: {entregasHoy.total} entregas</span>
                        </div>
                    </Card>

                    <Card className="p-3 flex flex-wrap items-center justify-between gap-3">
                        <SegmentedControl options={OPCIONES_STATUS} value={filtroStatus} onChange={setFiltroStatus} />
                        <Input
                            icon={Search}
                            placeholder="Buscar por factura o remisión..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            className="sm:w-72"
                        />
                        <span className="text-xs text-muted">Total: {total} registros</span>
                    </Card>

                    <DataTable
                        columns={columns}
                        rows={pedidos}
                        loading={loading}
                        loadingText="Cargando pedidos de egreso..."
                        emptyText="No se encontraron pedidos de egreso."
                        pagination={
                            <Pagination
                                page={pagina}
                                pageSize={pageSize}
                                total={total}
                                onPageChange={setPagina}
                            />
                        }
                    />
                </>
            )}

            {/* Modal de validación del picking / preparación */}
            {pedidoAValidar && (
                <ValidarPreparacionModal
                    isOpen={!!pedidoAValidar}
                    onClose={() => setPedidoAValidar(null)}
                    pedido={pedidoAValidar}
                    onConfirmar={handleConfirmarProcesado}
                />
            )}
        </div>
    );
}