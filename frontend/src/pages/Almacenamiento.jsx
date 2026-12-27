import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Package, Scale, Warehouse, ArrowRight, ListPlus } from 'lucide-react';
import api from '../api/axios';
import { getEntidades, filtrarProveedores } from '../api/maestrosCache';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { Pagination } from '../components/ui/Pagination';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Combobox } from '../components/ui/Combobox';
import SearchBar from '../components/ui/SearchBar';
import { obtenerMensajeError } from '../utils/apiError';
import { formatVolume, formatWeight } from '../utils/format';

const TOLERANCIA_M3 = 0.000001;
const TOLERANCIA_KG = 0.005;

const evaluarCapacidadDestino = (ubicacion, volMover, pesoMover) => {
  if (!ubicacion) {
    return { excedeM3: false, excedeKg: false, excedeCapacidad: false, mensaje: '' };
  }

  const disponibleM3 = Number(ubicacion.disponible_m3) || 0;
  const disponibleKg = Number(ubicacion.disponible_kg) || 0;
  const excedeM3 = volMover > disponibleM3 + TOLERANCIA_M3;
  const excedeKg = pesoMover > disponibleKg + TOLERANCIA_KG;
  const partes = [];

  if (excedeM3) {
    partes.push(`Volumen: se requieren ${formatVolume(volMover)} m³ y hay disponibles ${formatVolume(disponibleM3)} m³`);
  }
  if (excedeKg) {
    partes.push(`Peso: se requieren ${formatWeight(pesoMover)} kg y hay disponibles ${formatWeight(disponibleKg)} kg`);
  }

  return {
    excedeM3,
    excedeKg,
    excedeCapacidad: excedeM3 || excedeKg,
    mensaje: partes.length > 0
      ? `Capacidad insuficiente en ${ubicacion.codigo_ubicacion}. ${partes.join('. ')}.`
      : '',
  };
};

// --- Tarjeta 1: Ocupación actual del destino ---
function OcupacionActual({ codigoUbicacion, pesoKg, volM3, capacidadM3, capacidadKg, disponibleM3, disponibleKg }) {
  return (
    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-primary-text mb-1">
        <Warehouse className="w-4 h-4" />
        Ocupación actual · {codigoUbicacion || '—'}
      </div>
      <p className="flex justify-between gap-3">
        <span className="text-muted">Volumen</span>
        <span className="font-medium text-[#b45309] tabular-nums">
          {formatVolume(volM3)} / {formatVolume(capacidadM3)} m³
          {' '}(libre: {formatVolume(disponibleM3)} m³)
        </span>
      </p>
      <p className="flex justify-between gap-3">
        <span className="text-muted">Peso</span>
        <span className="font-medium text-[#1d4ed8] tabular-nums">
          {formatWeight(pesoKg)} / {formatWeight(capacidadKg)} kg
          {' '}(libre: {formatWeight(disponibleKg)} kg)
        </span>
      </p>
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
        <span className="font-medium text-[#b45309]">{formatVolume(volTotal)} m³</span>
      </p>
      <p className="flex justify-between">
        <span className="text-muted">Peso total</span>
        <span className="font-medium text-[#1d4ed8]">{formatWeight(pesoTotal)} kg</span>
      </p>
    </div>
  );
}

// --- Tarjeta 3: Proyección después del movimiento ---
function Proyeccion({
  codigoUbicacion,
  pesoActual,
  volActual,
  pesoMover,
  volMover,
  capacidadM3,
  capacidadKg,
  excedeM3,
  excedeKg,
}) {
  const pesoProyectado = (Number(pesoActual) || 0) + (Number(pesoMover) || 0);
  const volProyectado = (Number(volActual) || 0) + (Number(volMover) || 0);

  return (
    <div className="p-3 bg-surface-alt rounded-control text-sm space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-primary-text mb-1">
        <ArrowRight className="w-4 h-4" />
        Proyección tras el movimiento · {codigoUbicacion || '—'}
      </div>
      <p className="flex justify-between gap-3">
        <span className="text-muted">Volumen proyectado</span>
        <span className={`font-medium tabular-nums ${excedeM3 ? 'text-danger' : 'text-[#b45309]'}`}>
          {formatVolume(volProyectado)} / {formatVolume(capacidadM3)} m³
        </span>
      </p>
      <p className="flex justify-between gap-3">
        <span className="text-muted">Peso proyectado</span>
        <span className={`font-medium tabular-nums ${excedeKg ? 'text-danger' : 'text-[#1d4ed8]'}`}>
          {formatWeight(pesoProyectado)} / {formatWeight(capacidadKg)} kg
        </span>
      </p>
    </div>
  );
}

export default function Almacenamiento() {
  const navigate = useNavigate();
  const [ubicaciones, setUbicaciones] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [loading, setLoading] = useState(true);

  const [proveedorId, setProveedorId] = useState('');
  const [ubicacionOrigenId, setUbicacionOrigenId] = useState('');
  const [ubicacionDestinoId, setUbicacionDestinoId] = useState('');
  const [cantidad, setCantidad] = useState('');

  const [itemSeleccionado, setItemSeleccionado] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Inventario paginado del origen (filtrado por proveedor y ubicación)
  const origen = usePaginatedList('/almacenamiento/inventario', {
    params: {
      ubicacion_id: ubicacionOrigenId || undefined,
      proveedor_id: proveedorId || undefined,
    },
    enabled: Boolean(ubicacionOrigenId && proveedorId),
  });

  const cargarDatos = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const [resUbic, entidades] = await Promise.all([
        api.get('/almacenamiento/ubicaciones'),
        getEntidades(),
      ]);
      setUbicaciones(resUbic.data);
      setProveedores(filtrarProveedores(entidades));
    } catch {
      setErrorMsg('Error al obtener la información de inventario y ubicaciones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => cargarDatos());
  }, []);

  const handleProveedorChange = (e) => {
    const nuevoProveedorId = e.target.value;
    setSuccessMsg('');
    setErrorMsg('');
    setProveedorId(nuevoProveedorId);
    setItemSeleccionado(null);
    setCantidad('');
    origen.setBusqueda('');
  };

  const handleOrigenChange = (e) => {
    const origId = e.target.value;
    setSuccessMsg('');
    setUbicacionOrigenId(origId);
    setItemSeleccionado(null);
    setCantidad('');
    origen.setBusqueda('');
  };

  const confirmarCodigo = async (e) => {
    e?.preventDefault?.();
    setSuccessMsg('');
    setItemSeleccionado(null);
    setCantidad('');
    if (!proveedorId) {
      setErrorMsg('Seleccione primero un proveedor.');
      return;
    }
    const termino = origen.busqueda.trim().toLowerCase();
    if (!termino) {
      setErrorMsg('Escribe el código exacto del producto.');
      return;
    }
    try {
      const res = await api.get('/almacenamiento/inventario', {
        params: {
          codigo: origen.busqueda.trim(),
          ubicacion_id: ubicacionOrigenId,
          proveedor_id: proveedorId,
          page_size: 20,
        },
      });
      const coincidencias = (res.data?.items || []).filter(
        (i) => (i.producto?.codigo ?? '').trim().toLowerCase() === termino
      );
      if (coincidencias.length === 1) {
        setItemSeleccionado(coincidencias[0]);
        setErrorMsg('');
      } else if (coincidencias.length > 1) {
        setErrorMsg('El código ingresado coincide con más de una existencia. Verifique los datos.');
      } else {
        setErrorMsg('No se encontró existencia con ese código para el proveedor seleccionado en la ubicación origen.');
      }
    } catch {
      setErrorMsg('Error al buscar el código. Intente nuevamente.');
    }
  };

  const handleBuscarYSeleccionar = (e) => {
    if (e.key !== 'Enter') return;
    confirmarCodigo(e);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!proveedorId) {
      setErrorMsg('Debe seleccionar un proveedor.');
      return;
    }

    if (!itemSeleccionado) {
      setErrorMsg('Debe seleccionar un producto de origen.');
      return;
    }

    if (String(itemSeleccionado.producto?.proveedor_id) !== String(proveedorId)) {
      setErrorMsg('El producto seleccionado no pertenece al proveedor indicado.');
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

    const destinoActual = ubicaciones.find((u) => String(u.id) === String(ubicacionDestinoId));
    const volMoverActual = (Number(itemSeleccionado.producto?.volumen_m3) || 0) * Number(cantidad);
    const pesoMoverActual = (Number(itemSeleccionado.producto?.peso_kg) || 0) * Number(cantidad);
    const evaluacionDestino = evaluarCapacidadDestino(destinoActual, volMoverActual, pesoMoverActual);
    if (evaluacionDestino.excedeCapacidad) {
      setErrorMsg(evaluacionDestino.mensaje);
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ubicacion_origen_id: Number(ubicacionOrigenId),
        ubicacion_destino_id: Number(ubicacionDestinoId),
        proveedor_id: Number(proveedorId),
        producto_id: itemSeleccionado.producto_id,
        cantidad: Number(cantidad)
      };

      const res = await api.post('/almacenamiento/transferencia', payload);
      setSuccessMsg(res.data?.message || 'Transferencia realizada con éxito.');

      setProveedorId('');
      setUbicacionOrigenId('');
      setUbicacionDestinoId('');
      setCantidad('');
      setItemSeleccionado(null);

      await cargarDatos();
    } catch (err) {
      setErrorMsg(obtenerMensajeError(err, 'Error al procesar la transferencia.'));
    } finally {
      setSubmitting(false);
    }
  };

  const getCodigoUbicacion = (ub) => ub.codigo_ubicacion;

  const proveedorOptions = proveedores.map((p) => ({
    value: p.id,
    label: `${p.ruc_ci} - ${p.razon_social_nombre}`,
  }));
  const proveedorSeleccionado = proveedores.find(
    (p) => String(p.id) === String(proveedorId)
  );

  const ubicacionOrigenOptions = ubicaciones.map((ub) => ({
    value: ub.id,
    label: getCodigoUbicacion(ub),
  }));
  const ubicacionDestinoOptions = ubicaciones
    .filter((ub) => String(ub.id) !== String(ubicacionOrigenId))
    .map((ub) => ({ value: ub.id, label: getCodigoUbicacion(ub) }));

  const cantNum = Number(cantidad) || 0;
  const pesoUnitario = Number(itemSeleccionado?.producto?.peso_kg || 0);
  const volUnitarioM3 = Number(itemSeleccionado?.producto?.volumen_m3 || 0);
  const pesoMover = pesoUnitario * cantNum;
  const volMover = volUnitarioM3 * cantNum;

  const destSeleccionado = ubicaciones.find((u) => String(u.id) === String(ubicacionDestinoId));

  const pesoActualDestino = Number(destSeleccionado?.ocupado_kg || 0);
  const volActualDestino = Number(destSeleccionado?.ocupado_m3 || 0);
  const capacidadDestinoM3 = Number(destSeleccionado?.capacidad_m3 || 0);
  const capacidadDestinoKg = Number(destSeleccionado?.capacidad_kg || 0);
  const disponibleDestinoM3 = Number(destSeleccionado?.disponible_m3 || 0);
  const disponibleDestinoKg = Number(destSeleccionado?.disponible_kg || 0);

  const hayMovimientoValido = Boolean(itemSeleccionado && cantNum > 0);
  const hayDestino = Boolean(destSeleccionado);
  const evaluacionDestino = evaluarCapacidadDestino(destSeleccionado, volMover, pesoMover);

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <PageHeader
        icon={Boxes}
        title="Almacenamiento y asignación de ubicaciones"
        description="Reubique mercaderías entre ubicaciones del depósito."
        actions={
          <Button
            onClick={() => navigate('/almacenamiento/carga-masiva')}
            disabled={loading || submitting}
          >
            <ListPlus className="w-4 h-4" />
            Carga masiva
          </Button>
        }
      />

      <Alert>{errorMsg}</Alert>
      <Alert variant="success">{successMsg}</Alert>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* --- ORIGEN --- */}
          <Section title="1. Ubicación de origen, proveedor y producto">
            <Field label="Ubicación de origen" required>
              <Combobox
                name="ubicacion_origen"
                value={ubicacionOrigenId}
                onChange={handleOrigenChange}
                disabled={loading || submitting}
                required
                placeholder="Buscar ubicación de origen"
                emptyText="No hay ubicaciones registradas"
                loading={loading}
                options={ubicacionOrigenOptions}
              />
            </Field>

            <Field label="Proveedor" required>
              <Combobox
                name="proveedor"
                value={proveedorId}
                onChange={handleProveedorChange}
                disabled={loading || submitting || !ubicacionOrigenId}
                required
                placeholder={ubicacionOrigenId ? 'Buscar proveedor por RUC o nombre' : 'Seleccione primero una ubicación de origen'}
                emptyText="No hay proveedores registrados"
                loading={loading}
                options={proveedorOptions}
              />
            </Field>

            <Field label="Código del producto en origen" required>
              <div className="flex gap-2 mb-2">
                <SearchBar
                  value={origen.busqueda}
                  onChange={(e) => { setSuccessMsg(''); origen.setBusqueda(e.target.value); }}
                  onEnter={handleBuscarYSeleccionar}
                  onClear={() => { origen.setBusqueda(''); setItemSeleccionado(null); setErrorMsg(''); setSuccessMsg(''); }}
                  placeholder="Ingrese el código exacto"
                  disabled={!proveedorId || !ubicacionOrigenId || submitting}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="primary"
                  onClick={confirmarCodigo}
                  disabled={!proveedorId || !ubicacionOrigenId || submitting || !origen.busqueda.trim()}
                >
                  Confirmar código
                </Button>
              </div>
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
                <p className="flex justify-between gap-3">
                  <span className="text-muted">Proveedor</span>
                  <span className="text-right">{proveedorSeleccionado?.razon_social_nombre || '—'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-muted">Código</span>
                  <span className="font-mono">{itemSeleccionado.producto?.codigo || '—'}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-muted">Descripción</span>
                  <span className="text-right">{itemSeleccionado.producto?.descripcion || '—'}</span>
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
                onChange={(e) => { setSuccessMsg(''); setCantidad(e.target.value); }}
                disabled={!itemSeleccionado || submitting}
                required
              />
            </Field>
          </Section>

          {/* --- DESTINO --- */}
          <Section title="2. Ubicación de destino">
            <Field label="Ubicación de destino" required>
              <Combobox
                name="ubicacion_destino"
                value={ubicacionDestinoId}
                onChange={(e) => { setSuccessMsg(''); setUbicacionDestinoId(e.target.value); }}
                disabled={loading || submitting}
                required
                placeholder="Buscar ubicación de destino"
                emptyText="No hay ubicaciones de destino registradas"
                loading={loading}
                options={ubicacionDestinoOptions}
              />
            </Field>

            <div className="space-y-3">
              {hayDestino && (
                <OcupacionActual
                  codigoUbicacion={destSeleccionado?.codigo_ubicacion}
                  pesoKg={pesoActualDestino}
                  volM3={volActualDestino}
                  capacidadM3={capacidadDestinoM3}
                  capacidadKg={capacidadDestinoKg}
                  disponibleM3={disponibleDestinoM3}
                  disponibleKg={disponibleDestinoKg}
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
                  capacidadM3={capacidadDestinoM3}
                  capacidadKg={capacidadDestinoKg}
                  excedeM3={evaluacionDestino.excedeM3}
                  excedeKg={evaluacionDestino.excedeKg}
                />
              )}

              {hayDestino && hayMovimientoValido && evaluacionDestino.excedeCapacidad && (
                <Alert>{evaluacionDestino.mensaje}</Alert>
              )}
            </div>
          </Section>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            disabled={
              submitting
              || loading
              || !itemSeleccionado
              || cantNum <= 0
              || !destSeleccionado
              || evaluacionDestino.excedeCapacidad
            }
          >
            {submitting ? 'Guardando...' : 'Confirmar reubicación'}
          </Button>
        </div>
      </form>

    </div>
  );
}