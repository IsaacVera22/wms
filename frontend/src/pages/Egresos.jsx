import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Save, RefreshCw, ListFilter, Plus, CheckCircle, Truck, Clock, Pencil, Trash2, Search, Eye } from 'lucide-react';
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
import { obtenerMensajeError } from '../utils/apiError';
import EgresoHeaderForm from '../components/egresos/EgresoHeaderForm';
import EgresoItemsTable from '../components/egresos/EgresoItemsTable';
import { ValidarPreparacionModal } from '../components/egresos/ValidarPreparacionModal';
import { EgresoDetalleModal } from '../components/egresos/EgresoDetalleModal';
import { DevolucionStockModal } from '../components/egresos/DevolucionStockModal';

const STATUS_CONFIG = {
    pendiente: { label: 'Pendiente', variant: 'danger' },
    procesado: { label: 'Procesado', variant: 'warning' },
    entregado: { label: 'Entregado', variant: 'success' },
};

const OPCIONES_STATUS = [
    { value: 'todos', label: 'Todos' },
    { value: 'pendiente', label: 'Pendiente' },
    { value: 'procesado', label: 'Procesado' },
    { value: 'entregado', label: 'Entregado' },
];

const FORM_VACIO = {
    proveedor_id: '',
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

    const hoy = new Date().toLocaleDateString('es-ES');

    const [entidades, setEntidades] = useState([]);
    const [vehiculos, setVehiculos] = useState([]);
    const [cargandoMaestros, setCargandoMaestros] = useState(true);

    const [pedidoAValidar, setPedidoAValidar] = useState(null);
    const [pedidoDetalle, setPedidoDetalle] = useState(null);
    const [devolucionSolicitud, setDevolucionSolicitud] = useState(null);

    const [formData, setFormData] = useState(FORM_VACIO);
    const [pedidoEditando, setPedidoEditando] = useState(null);

    const [detalles, setDetalles] = useState([]);
    const [detallesIniciales, setDetallesIniciales] = useState([]);
    const [itemsValidos, setItemsValidos] = useState(false);
    const itemsRef = useRef(null);
    const [documentoError, setDocumentoError] = useState(false);
    const [guardando, setGuardando] = useState(false);

    const cargarMaestros = async () => {
        try {
        const [resEnt, resVeh] = await Promise.allSettled([
            api.get('/maestros/entidades', { params: { solo_activas: true, page_size: 20 } }),
            api.get('/maestros/vehiculos', { params: { page_size: 20 } }),
        ]);
        const unwrap = (res) => Array.isArray(res?.data) ? res.data : (res?.data?.items || []);
        if (resEnt.status === 'fulfilled') setEntidades(unwrap(resEnt.value));
        if (resVeh.status === 'fulfilled') setVehiculos(unwrap(resVeh.value));
        if (resEnt.status === 'rejected' || resVeh.status === 'rejected') {
            console.error("Error al cargar maestros:", resEnt.reason || resVeh.reason);
        }
        } catch (err) {
            console.error("Error al cargar maestros:", err);
        } finally {
            setCargandoMaestros(false);
        }
    };

    useEffect(() => {
        Promise.resolve().then(() => cargarMaestros());
    }, []);

    const mensajeError = (err, porDefecto) => obtenerMensajeError(err, porDefecto);

    const esConflictoDevolucion = (detail) => (
        Boolean(detail) && typeof detail === 'object' && detail.code === 'devolucion_requerida'
    );

    const handleHeaderChange = (e) => {
        const { name, value } = e.target;
        if (name === 'proveedor_id' && value !== formData.proveedor_id && detalles.length > 0) {
            if (!window.confirm('Al cambiar de proveedor se eliminarán los ítems agregados. ¿Continuar?')) return;
            setDetalles([]);
            setDetallesIniciales([]);
            setItemsValidos(false);
        }
        setFormData(prev => ({ ...prev, [name]: value }));

        if ((name === 'nro_factura' || name === 'nro_remision') && value.trim()) {
            setDocumentoError(false);
        }
    };

    const resetForm = () => {
        setFormData(FORM_VACIO);
        setDetalles([]);
        setDetallesIniciales([]);
        setItemsValidos(false);
        setPedidoEditando(null);
        setDocumentoError(false);
    };

    const handleEditar = (p) => {
        const proveedoresDelPedido = new Set(
            (p.detalles || [])
                .map(d => d.producto?.proveedor_id)
                .filter(id => id !== null && id !== undefined)
        );
        if (proveedoresDelPedido.size > 1) {
            alert('Este pedido contiene productos de varios proveedores. Selecciona el proveedor correspondiente y revisa los ítems antes de guardar.');
        }
        const proveedorId = (p.detalles || [])[0]?.producto?.proveedor_id ?? '';
        setFormData({
            proveedor_id: proveedorId ? String(proveedorId) : '',
            consignatario_id: p.consignatario_id ?? '',
            empresa_transporte_id: p.empresa_transporte_id ?? '',
            chofer_id: p.chofer_id ?? '',
            vehiculo_id: p.vehiculo_id ?? '',
            nro_factura: p.nro_factura,
            nro_remision: p.nro_remision,
            fecha_despacho_requerida: p.fecha_despacho_requerida
        });
        const detallesPedido = p.detalles.map(d => {
            const cantidad = Number(d.cantidad) || 0;
            return {
                producto_id: d.producto_id,
                codigo: d.producto?.codigo,
                descripcion: d.producto?.descripcion,
                proveedor_id: d.producto?.proveedor_id,
                cantidad: d.cantidad,
                volumen_m3: cantidad ? Number(d.volumen_total_m3) / cantidad : 0,
                peso_kg: cantidad ? Number(d.peso_total_kg) / cantidad : 0,
                volumen_total_m3: d.volumen_total_m3,
                peso_total_kg: d.peso_total_kg
            };
        });
        setDetalles(detallesPedido);
        setDetallesIniciales(detallesPedido);
        setItemsValidos(false);
        setPedidoEditando(p);
        setDocumentoError(false);
        setVista('crear');
    };

    const handleEliminar = async (id) => {
        if (!window.confirm(`Eliminar el pedido #${id}?`)) return;
        try {
            await api.delete(`/egresos/${id}`);
            alert("Pedido eliminado");
            recargar();
        } catch (err) {
            const detail = err.response?.data?.detail;
            if (esConflictoDevolucion(detail)) {
                setDevolucionSolicitud({
                    version: 1,
                    conflicto: detail,
                    accion: { tipo: 'eliminar', pedidoId: id },
                });
                return;
            }
            alert(mensajeError(err, "Error al eliminar el pedido."));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.proveedor_id) {
            alert('Debes seleccionar un proveedor.');
            return;
        }

        if (!formData.nro_factura?.trim() && !formData.nro_remision?.trim()) {
            setDocumentoError(true);
            return;
        }

        let detallesAGuardar = detalles;
        let validosAhora = itemsValidos;
        if (itemsRef.current?.commit) {
            const resultado = await itemsRef.current.commit();
            detallesAGuardar = resultado.detalles;
            validosAhora = resultado.valido;
            setDetalles(detallesAGuardar);
            setItemsValidos(validosAhora);
        }

        if (detallesAGuardar.length === 0) {
            alert("Debes agregar al menos un producto al detalle del egreso.");
            return;
        }
        if (!validosAhora) {
            alert("Corrige los códigos, cantidades o existencias marcados antes de guardar.");
            return;
        }

        const payload = {
            consignatario_id: Number(formData.consignatario_id),
            empresa_transporte_id: formData.empresa_transporte_id ? Number(formData.empresa_transporte_id) : null,
            chofer_id: formData.chofer_id ? Number(formData.chofer_id) : null,
            vehiculo_id: formData.vehiculo_id ? Number(formData.vehiculo_id): null,
            nro_factura: formData.nro_factura,
            nro_remision: formData.nro_remision,
            fecha_despacho_requerida: formData.fecha_despacho_requerida,
            detalles: detallesAGuardar.map(d => ({
                producto_id: d.producto_id,
                cantidad: d.cantidad
            }))
        };

        try {
            setGuardando(true);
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
            const detail = err.response?.data?.detail;
            if (pedidoEditando && esConflictoDevolucion(detail)) {
                setDevolucionSolicitud({
                    version: 1,
                    conflicto: detail,
                    accion: {
                        tipo: 'actualizar',
                        pedidoId: pedidoEditando.id,
                        payload,
                    },
                });
                return;
            }
            alert(mensajeError(err, "Error al guardar el pedido de egreso."));
        } finally {
            setGuardando(false);
        }
    };

    const handleConfirmarProcesado = async (pedidoId, detallesPreparados) => {
        try {
            await api.patch(`/egresos/${pedidoId}/status`, {
                nuevo_status: 'procesado',
                detalles_preparados: detallesPreparados
            });
            alert("Pedido marcado como PROCESADO con exito.");
            setPedidoAValidar(null);
            recargar({ silent: true });
        } catch (err) {
            const detail = err.response?.data?.detail;
            if (esConflictoDevolucion(detail)) {
                setPedidoAValidar(null);
                setDevolucionSolicitud({
                    version: 1,
                    conflicto: detail,
                    accion: {
                        tipo: 'procesar',
                        pedidoId,
                        payload: {
                            nuevo_status: 'procesado',
                            detalles_preparados: detallesPreparados,
                        },
                    },
                });
                return;
            }
            alert(mensajeError(err, "Error al procesar el pedido."));
        }
    };

    const handleConfirmarDevolucion = async (items) => {
        if (!devolucionSolicitud) return;
        const { accion } = devolucionSolicitud;

        try {
            if (accion.tipo === 'eliminar') {
                await api.delete(`/egresos/${accion.pedidoId}`, { data: { items } });
                alert("Pedido eliminado");
            } else if (accion.tipo === 'actualizar') {
                await api.put(`/egresos/${accion.pedidoId}`, {
                    ...accion.payload,
                    devoluciones: items,
                });
                alert("Pedido actualizado con exito!");
                resetForm();
                setVista('lista');
            } else if (accion.tipo === 'procesar') {
                await api.patch(`/egresos/${accion.pedidoId}/status`, {
                    ...accion.payload,
                    devoluciones: items,
                });
                alert("Pedido marcado como PROCESADO con exito.");
                setPedidoAValidar(null);
            }

            setDevolucionSolicitud(null);
            await recargar({ silent: true });
        } catch (err) {
            const detail = err.response?.data?.detail;
            if (esConflictoDevolucion(detail)) {
                setDevolucionSolicitud((previo) => (
                    previo
                        ? { ...previo, conflicto: detail, version: (previo.version || 1) + 1 }
                        : previo
                ));
            }
            throw err;
        }
    };

    const handleMarcarEntregado = async (pedidoId) => {
        if (!window.confirm("Confirmar entrega al chofer/transportista? Esta accion finalizara el egreso.")) return;
        try {
            await api.patch(`/egresos/${pedidoId}/status`, {
                nuevo_status: 'entregado'
            });
            alert("Pedido entregado correctamente.");
            recargar({ silent: true });
        } catch (err) {
            alert(mensajeError(err, "Error al entregar el pedido."));
        }
    };

    const egresoResetKey = pedidoEditando ? `pedido-${pedidoEditando.id}` : 'nuevo';
    const egresoStockReservado = useMemo(() => {
        if (!pedidoEditando) return {};
        return pedidoEditando.detalles.reduce((acc, d) => {
            acc[d.producto_id] = (acc[d.producto_id] || 0) + Number(d.cantidad);
            return acc;
        }, {});
    }, [pedidoEditando]);

    const columns = [
        { key: 'id', header: '# Reg.', render: (p) => <span className="font-medium">#{p.id}</span> },
        { key: 'consignatario', header: 'Consignatario', render: (p) => p.consignatario?.razon_social_nombre || '-' },
        { key: 'factura', header: 'Factura', render: (p) => <span className="font-mono">{p.nro_factura || ''}</span> },
        { key: 'remision', header: 'Remisión', render: (p) => <span className="font-mono">{p.nro_remision || ''}</span> },
        { key: 'transportista', header: 'Transportista', render: (p) => p.empresa_transporte?.razon_social_nombre || '' },
        { key: 'chofer', header: 'Chofer', render: (p) => p.chofer?.razon_social_nombre || '' },
        { key: 'vehiculo', header: 'Vehículo', render: (p) => <span className="font-mono">{p.vehiculo?.matricula || ''}</span> },
        { key: 'fecha', header: 'Fecha despacho', align: 'center', render: (p) => p.fecha_despacho_requerida },
        {
            key: 'status',
            header: 'Estado',
            align: 'center',
            render: (p) => {
                const st = STATUS_CONFIG[p.status] || { label: p.status, variant: 'neutral' };
                return <Badge variant={st.variant}>{st.label}</Badge>;
            },
        },
        {
            key: 'acciones',
            header: 'Acciones',
            align: 'right',
            render: (p) => (
                <div className="flex items-center justify-end gap-1">
                    <Button size="sm" variant="secondary" onClick={() => setPedidoDetalle(p)} title="Ver detalle">
                        <Eye className="w-4 h-4" />
                        Detalle
                    </Button>
                    {p.status === 'pendiente' && (
                        <>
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
                        <Button size="sm" variant="info" onClick={() => handleMarcarEntregado(p.id)}>
                            <Truck className="w-3 h-3" />
                            Confirmar entrega
                        </Button>
                    )}

                    {p.status === 'entregado' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-sm font-medium text-white bg-traffic-green rounded-control">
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
                                <Button type="submit" form="egreso-form" variant="primary" disabled={guardando || !itemsValidos}>
                                    {guardando ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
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
                        documentoError={documentoError}
                        cargandoOpciones={cargandoMaestros}
                    />

                    <EgresoItemsTable
                        ref={itemsRef}
                        consignatarioId={formData.consignatario_id}
                        proveedorId={formData.proveedor_id}
                        setDetalles={setDetalles}
                        onValidChange={setItemsValidos}
                        initialDetalles={pedidoEditando ? detallesIniciales : []}
                        resetKey={egresoResetKey}
                        stockReservado={egresoStockReservado}
                    />
                </form>
            ) : (
                <>
                    {filtroStatus === 'entregado' && (
                        <p className="px-1 text-sm text-muted">
                            Solo se muestran entregas de hoy ({hoy}).{' '}
                            <Link to="/reportes/egresos" className="underline hover:text-app-text">
                                Ver por fecha en reporte de egresos
                            </Link>
                        </p>
                    )}

                    <Card className="p-3 flex flex-wrap items-center justify-between gap-3">
                        <SegmentedControl options={OPCIONES_STATUS} value={filtroStatus} onChange={setFiltroStatus} />
                        <Input
                            icon={Search}
                            placeholder="Buscar por factura o remisión..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            className="sm:w-72"
                        />
                        <span className="text-sm text-muted">Total: {total} registros</span>
                    </Card>

                    <DataTable
                        nowrap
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

            {pedidoAValidar && (
                <ValidarPreparacionModal
                    key={pedidoAValidar.id}
                    isOpen={!!pedidoAValidar}
                    onClose={() => setPedidoAValidar(null)}
                    pedido={pedidoAValidar}
                    onConfirmar={handleConfirmarProcesado}
                />
            )}

            {pedidoDetalle && (
                <EgresoDetalleModal
                    isOpen={!!pedidoDetalle}
                    onClose={() => setPedidoDetalle(null)}
                    pedido={pedidoDetalle}
                />
            )}

            {devolucionSolicitud && (
                <DevolucionStockModal
                    key={devolucionSolicitud.version || 1}
                    isOpen={!!devolucionSolicitud}
                    onClose={() => setDevolucionSolicitud(null)}
                    conflicto={devolucionSolicitud.conflicto}
                    onConfirmar={handleConfirmarDevolucion}
                />
            )}
        </div>
    );
}