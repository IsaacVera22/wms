import { useState, useEffect } from 'react';
import { Boxes, Package, Search, Scale, Warehouse, ArrowRight } from 'lucide-react';
import api from '../api/axios';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { Pagination } from '../components/ui/Pagination';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import BuscadorStockModal from '../components/ui/BuscadorStockModal'; // <-- IMPORTAMOS EL MODAL

// --- Tarjeta 1: Ocupación actual del destino ---
function OcupacionActual({ codigoUbicacion, pesoKg, volM3, loading }) {
  return (
    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-primary-text mb-1">
        <Warehouse className="w-4 h-4" />
        Ocupación actual · {codigoUbicacion || '—'}
      </div>
      {loading ? (
        <p className="text-sm text-muted">Cargando ocupación…</p>
      ) : (
        <>
          <p className="flex justify-between">
            <span className="text-muted">Volumen en destino</span>
            <span className="font-medium text-[#b45309]">{Number(volM3).toFixed(6)} m³</span>
          </p>
          <p className="flex justify-between">
            <span className="text-muted">Peso en destino</span>
            <span className="font-medium text-[#1d4ed8]">{Number(pesoKg).toFixed(2)} kg</span>
          </p>
        </>
      )}
    </div>
  );
}

// --- Tarjeta 2: Resumen del movimiento ---
function ResumenMovimiento({ cantidad, pesoUnitario, volUnitario, codigo, descripcion }) {
  const cant = Number(cantidad) || 0;
  const pesoTotal = (Number(pesoUnitario) || 0) * cant;
  const volTotal = (Number(volUnitario) || 0) * cant;

  return (
    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-primary-text mb-1">
        <Scale className="w-4 h-4" />
        Resumen del movimiento
      </div>
      <p className="flex justify-between">
        <span className="text-muted">Producto</span>
        <span className="font-mono">{codigo} — {descripcion}</span>
      </p>
      <p className="flex justify-between">
        <span className="text-muted">Unidades a mover</span>
        <span className="font-medium">{cant}</span>
      </p>
      <p className="flex justify-between">
        <span className="text-muted">Volumen total</span>
        <span className="font-medium text-[#b45309]">{volTotal.toFixed(6)} m³</span>
      </p>
      <p className="flex justify-between">
        <span className="text-muted">Peso total</span>
        <span className="font-medium text-[#1d4ed8]">{pesoTotal.toFixed(2)} kg</span>
      </p>
    </div>
  );
}

// --- Tarjeta 3: Proyección después del movimiento ---
function Proyeccion({ codigoUbicacion, pesoActual, volActual, pesoMover, volMover }) {
  const pesoProyectado = (Number(pesoActual) || 0) + (Number(pesoMover) || 0);
  const volProyectado = (Number(volActual) || 0) + (Number(volMover) || 0);

  return (
    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-primary-text mb-1">
        <ArrowRight className="w-4 h-4" />
        Proyección tras el movimiento · {codigoUbicacion || '—'}
      </div>
      <p className="flex justify-between">
        <span className="text-muted">Volumen proyectado</span>
        <span className="font-medium text-[#b45309]">{volProyectado.toFixed(6)} m³</span>
      </p>
      <p className="flex justify-between">
        <span className="text-muted">Peso proyectado</span>
        <span className="font-medium text-[#1d4ed8]">{pesoProyectado.toFixed(2)} kg</span>
      </p>
    </div>
  );
}

export default function Almacenamiento() {
  const [ubicaciones, setUbicaciones] = useState([]);
  const [loading, setLoading] = useState(true);

  const [ubicacionOrigenId, setUbicacionOrigenId] = useState('');
  const [ubicacionDestinoId, setUbicacionDestinoId] = useState('');
  const [cantidad, setCantidad] = useState('');

  const [itemSeleccionado, setItemSeleccionado] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false); // <-- NUEVO ESTADO PARA EL MODAL

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Inventario paginado del origen (para buscar/seleccionar la existencia)
  const origen = usePaginatedList('/almacenamiento/inventario', {
    params: { ubicacion_id: ubicacionOrigenId || undefined },
    enabled: Boolean(ubicacionOrigenId),
  });

  // Inventario paginado del destino (solo lo usamos por sus `totales`)
  const destino = usePaginatedList('/almacenamiento/inventario', {
    params: { ubicacion_id: ubicacionDestinoId || undefined },
    enabled: Boolean(ubicacionDestinoId),
  });

  const cargarDatos = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const resUbic = await api.get('/almacenamiento/ubicaciones');
      setUbicaciones(resUbic.data);
    } catch {
      setErrorMsg('Error al obtener la información de inventario y ubicaciones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => cargarDatos());
  }, []);

  const stockDisponibleEnOrigen = origen.items;

  const handleOrigenChange = (e) => {
    const origId = e.target.value;
    setUbicacionOrigenId(origId);
    setItemSeleccionado(null);
    setCantidad('');
  };

  const handleBuscarYSeleccionar = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const termino = origen.busqueda.trim().toLowerCase();
    if (!termino) {
      setErrorMsg('Escribe un código o lote para buscar.');
      setItemSeleccionado(null);
      setCantidad('');
      return;
    }
    const item = stockDisponibleEnOrigen.find((i) =>
      (i.producto?.codigo ?? '').toLowerCase().includes(termino) ||
      (i.producto?.descripcion ?? '').toLowerCase().includes(termino)
    );
    if (item) {
      setItemSeleccionado(item);
      setCantidad('');
      setErrorMsg('');
    } else {
      setErrorMsg('No se encontró existencia con ese código o lote en la ubicación origen.');
      setItemSeleccionado(null);
      setCantidad('');
    }
  };

  // Seleccionar desde el modal
  const handleSelectFromModal = (item) => {
    setItemSeleccionado(item);
    setCantidad('');
    setErrorMsg('');
    origen.setBusqueda(item.producto?.codigo || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!itemSeleccionado) {
      setErrorMsg('Debe seleccionar un producto/lote de origen.');
      return;
    }

    if (Number(cantidad) <= 0 || Number(cantidad) > itemSeleccionado.cantidad) {
      setErrorMsg(`La cantidad debe estar entre 1 y ${itemSeleccionado.cantidad}.`);
      return;
    }

    if (String(ubicacionOrigenId) === String(ubicacionDestinoId)) {
      setErrorMsg('La ubicación de destino debe ser diferente a la de origen.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ubicacion_origen_id: Number(ubicacionOrigenId),
        ubicacion_destino_id: Number(ubicacionDestinoId),
        producto_id: itemSeleccionado.producto_id,
        lote: itemSeleccionado.lote,
        cantidad: Number(cantidad)
      };

      const res = await api.post('/almacenamiento/transferencia', payload);
      setSuccessMsg(res.data?.message || 'Transferencia realizada con éxito.');

      setUbicacionOrigenId('');
      setUbicacionDestinoId('');
      setCantidad('');
      setItemSeleccionado(null);

      await cargarDatos();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Error al procesar la transferencia.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const getCodigoUbicacion = (ub) => ub.codigo_ubicacion;

  const cantNum = Number(cantidad) || 0;
  const pesoUnitario = Number(itemSeleccionado?.producto?.peso_kg || 0);
  const volUnitarioM3 = Number(itemSeleccionado?.producto?.volumen_m3 || 0);
  const pesoMover = pesoUnitario * cantNum;
  const volMover = volUnitarioM3 * cantNum;

  const pesoActualDestino = Number(destino.totales?.peso_kg || 0);
  const volActualDestino = Number(destino.totales?.volumen_m3 || 0);

  const destSeleccionado = ubicaciones.find((u) => String(u.id) === String(ubicacionDestinoId));

  const hayMovimientoValido = Boolean(itemSeleccionado && cantNum > 0);
  const hayDestino = Boolean(destSeleccionado);

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <PageHeader
        icon={Boxes}
        title="Almacenamiento y asignación de ubicaciones"
        description="Reubique mercaderías entre ubicaciones del depósito."
      />

      <Alert>{errorMsg}</Alert>
      <Alert variant="success">{successMsg}</Alert>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* --- ORIGEN --- */}
          <Section title="1. Ubicación y producto de origen">
            <Field label="Ubicación de origen" required>
              <Select
                value={ubicacionOrigenId}
                onChange={handleOrigenChange}
                disabled={loading || submitting}
                required
              >
                <option value="">Seleccionar ubicación</option>
                {ubicaciones.map((ub) => (
                  <option key={ub.id} value={ub.id}>
                    {getCodigoUbicacion(ub)} {ub.es_cuarentena ? '(Cuarentena)' : ''}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Código / producto en origen" required>
              <div className="flex gap-2 mb-2">
                <Input
                  placeholder="Buscar código o lote y presionar Enter..."
                  value={origen.busqueda}
                  onChange={(e) => origen.setBusqueda(e.target.value)}
                  onKeyDown={handleBuscarYSeleccionar}
                  disabled={!ubicacionOrigenId || submitting}
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  disabled={!ubicacionOrigenId || submitting}
                  className="px-3 py-2 bg-white border border-border rounded-control hover:bg-surface-alt transition-colors text-muted hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Buscar en el stock disponible"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
              
              <p className="text-sm text-muted">
                Escribe el código o lote y presiona <span className="font-mono">Enter</span>, o usa la lupa.
              </p>
              <Pagination
                page={origen.pagina}
                pageSize={origen.pageSize}
                total={origen.total}
                onPageChange={origen.setPagina}
              />
            </Field>

            {itemSeleccionado && (
              <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
                <div className="flex items-center gap-1.5 font-medium text-primary-text">
                  <Package className="w-4 h-4" />
                  Información de existencia
                </div>
                <p className="flex justify-between">
                  <span className="text-muted">ID producto</span>
                  <span>{itemSeleccionado.producto_id}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-muted">Lote</span>
                  <span>{itemSeleccionado.lote}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-muted">Stock disponible</span>
                  <span className="font-medium">{itemSeleccionado.cantidad} unidades</span>
                </p>
              </div>
            )}

            <Field label="Cantidad a transferir" required>
              <Input
                type="number"
                min="1"
                max={itemSeleccionado ? itemSeleccionado.cantidad : ''}
                placeholder="Ingrese cantidad"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                disabled={!itemSeleccionado || submitting}
                required
              />
            </Field>
          </Section>

          {/* --- DESTINO --- */}
          <Section title="2. Ubicación de destino">
            <Field label="Ubicación de destino" required>
              <Select
                value={ubicacionDestinoId}
                onChange={(e) => setUbicacionDestinoId(e.target.value)}
                disabled={loading || submitting}
                required
              >
                <option value="">Seleccionar ubicación de destino</option>
                {ubicaciones.map((ub) => (
                  <option
                    key={ub.id}
                    value={ub.id}
                    disabled={String(ub.id) === String(ubicacionOrigenId)}
                  >
                    {getCodigoUbicacion(ub)}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="space-y-3">
              {hayDestino && (
                <OcupacionActual
                  codigoUbicacion={destSeleccionado?.codigo_ubicacion}
                  pesoKg={pesoActualDestino}
                  volM3={volActualDestino}
                  loading={destino.loading}
                />
              )}

              {hayMovimientoValido && (
                <ResumenMovimiento
                  cantidad={cantNum}
                  pesoUnitario={pesoUnitario}
                  volUnitario={volUnitarioM3}
                  codigo={itemSeleccionado.producto?.codigo || ''}
                  descripcion={itemSeleccionado.producto?.descripcion || ''}
                />
              )}

              {hayDestino && hayMovimientoValido && (
                <Proyeccion
                  codigoUbicacion={destSeleccionado?.codigo_ubicacion}
                  pesoActual={pesoActualDestino}
                  volActual={volActualDestino}
                  pesoMover={pesoMover}
                  volMover={volMover}
                />
              )}
            </div>
          </Section>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            disabled={submitting || loading || !itemSeleccionado || cantNum <= 0}
          >
            {submitting ? 'Guardando...' : 'Confirmar reubicación'}
          </Button>
        </div>
      </form>

      {/* MODAL DE BÚSQUEDA DE STOCK */}
      <BuscadorStockModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        items={stockDisponibleEnOrigen}
        onSelect={handleSelectFromModal}
      />
    </div>
  );
}