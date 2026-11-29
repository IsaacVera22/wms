import { useState, useEffect } from 'react';
import { Boxes, Package, Search } from 'lucide-react';
import api from '../api/axios';
import { usePaginatedList } from '../hooks/usePaginatedList';
import { Pagination } from '../components/ui/Pagination';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import CapacityMetric from '../components/ui/CapacityMetric';

export default function Almacenamiento() {
  // Cargas maestras
  const [ubicaciones, setUbicaciones] = useState([]);
  const [loading, setLoading] = useState(true);

  // Campos del formulario
  const [ubicacionOrigenId, setUbicacionOrigenId] = useState('');
  const [ubicacionDestinoId, setUbicacionDestinoId] = useState('');
  const [cantidad, setCantidad] = useState('');

  // Datos calculados/autocompletados del item seleccionado
  const [itemSeleccionado, setItemSeleccionado] = useState(null);

  // Estados de interfaz
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Inventario paginado: origen alimenta el selector; destino solo aporta los totales de capacidad
  const origen = usePaginatedList('/almacenamiento/inventario', {
    params: { ubicacion_id: ubicacionOrigenId || undefined },
    enabled: Boolean(ubicacionOrigenId),
  });
  const destino = usePaginatedList('/almacenamiento/inventario', {
    params: { ubicacion_id: ubicacionDestinoId || undefined },
    enabled: Boolean(ubicacionDestinoId),
  });

  // Carga inicial de ubicaciones (el inventario se carga bajo demanda)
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

  // El backend ya filtra por ubicación de origen
  const stockDisponibleEnOrigen = origen.items;

  // Al cambiar la ubicación de origen, reseteamos el producto y destino
  const handleOrigenChange = (e) => {
    const origId = e.target.value;
    setUbicacionOrigenId(origId);
    setItemSeleccionado(null);
    setCantidad('');
  };

  // Al presionar Enter en el buscador de código/lote, selecciona la existencia coincidente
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
      (i.lote ?? '').toLowerCase().includes(termino)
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

  // Enviar transferencia al backend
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

      // Limpiar formulario y recargar datos actualizados
      setUbicacionOrigenId('');
      setUbicacionDestinoId('');
      setCantidad('');
      setItemSeleccionado(null);

      await cargarDatos(); // los hooks vuelven a consultar al elegir nueva ubicación
    } catch (err) {
      const msg = err.response?.data?.detail || 'Error al procesar la transferencia.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Helper para mostrar el nombre/código de una ubicación
  const getCodigoUbicacion = (ub) => ub.codigo_ubicacion;

  const cantNum = Number(cantidad) || 0;
  
  const pesoUnitario = Number(itemSeleccionado?.producto?.peso_kg || 0);
  const volUnitarioM3 = Number(itemSeleccionado?.producto?.volumen_m3 || 0);

  const pesoTotalMover = pesoUnitario * cantNum;
  const volTotalMover = volUnitarioM3 * cantNum;

  const destSeleccionado = ubicaciones.find((u) => String(u.id) === String(ubicacionDestinoId));

  // Totales calculados en BD sobre todo el inventario del destino (no solo la página)
  const pesoOcupadoDestino = Number(destino.totales?.peso_kg || 0);
  const volOcupadoDestino = Number(destino.totales?.volumen_m3 || 0);

  const capPesoTotal = destSeleccionado ? Number(destSeleccionado.capacidad_peso_kg || 0) : 0;
  const capVolTotal = destSeleccionado ? Number(destSeleccionado.capacidad_volumen_m3 || 0) : 0;

  const pesoRestanteDestino = Math.max(0, capPesoTotal - pesoOcupadoDestino);
  const volRestanteDestino = Math.max(0, capVolTotal - volOcupadoDestino);


  const excedeCapacidad = destSeleccionado && !destSeleccionado.es_cuarentena && (
    volRestanteDestino <= 0 ||
    pesoRestanteDestino <= 0 ||
    (cantNum > 0 && (volTotalMover > volRestanteDestino || pesoTotalMover > pesoRestanteDestino))
  );

  // Espacio que quedaría restante tras aplicar la transferencia seleccionada (calculado en CapacityMetric)

  const pctOcupacionPesoTras =
    capPesoTotal > 0 ? ((pesoOcupadoDestino + pesoTotalMover) / capPesoTotal) * 100 : 0;
  const pctOcupacionVolTras =
    capVolTotal > 0 ? ((volOcupadoDestino + volTotalMover) / capVolTotal) * 100 : 0;

  const cabeTransferencia = Boolean(
    destSeleccionado && cantNum > 0 &&
    pesoTotalMover <= pesoRestanteDestino &&
    volTotalMover <= volRestanteDestino
  );

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <PageHeader
        icon={Boxes}
        title="Almacenamiento y asignación de ubicaciones"
        description="Reubique mercaderías validando la capacidad máxima de peso (kg) y volumen (m³) en destino."
      />

      {/* Cada Alert se dibuja solo si su mensaje tiene texto */}
      <Alert>{errorMsg}</Alert>
      <Alert variant="success">{successMsg}</Alert>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Dos secciones lado a lado en pantallas medianas; una debajo de otra en el celular */}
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
              <Input
                icon={Search}
                placeholder="Buscar código o lote..."
                value={origen.busqueda}
                onChange={(e) => origen.setBusqueda(e.target.value)}
                onKeyDown={handleBuscarYSeleccionar}
                disabled={!ubicacionOrigenId || submitting}
                className="mb-2"
              />
              <p className="text-[10px] text-muted">
                Escribe el código o lote y presiona <span className="font-mono">Enter</span> para seleccionar la existencia.
              </p>
              <Pagination
                page={origen.pagina}
                pageSize={origen.pageSize}
                total={origen.total}
                onPageChange={origen.setPagina}
              />
            </Field>

            {/* Datos autocompletados del producto elegido */}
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

          {/* --- DESTINO Y VALIDACIÓN --- */}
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
                    disabled={String(ub.id) === String(ubicacionOrigenId)} // no se puede mover a la misma ubicación
                  >
                    {getCodigoUbicacion(ub)} (Máx: {ub.capacidad_peso_kg} kg / {ub.capacidad_volumen_m3} m³)
                  </option>
                ))}
              </Select>
            </Field>

            {/* Capacidad y resumen se muestran en el panel inferior */}
          </Section>
        </div>

        {/* Panel inferior: validación de transferencia */}
        <Section title="¿Cabe la transferencia?" className="p-4 border rounded-control bg-surface">
          <CapacityMetric
            titulo="Capacidad de destino"
            nombreContenedor={destSeleccionado?.codigo_ubicacion}
            capacidadPeso={capPesoTotal}
            capacidadVol={capVolTotal}
            ocupadoPeso={pesoOcupadoDestino}
            ocupadoVol={volOcupadoDestino}
            aMoverPeso={pesoTotalMover}
            aMoverVol={volTotalMover}
          />

          {/* --- Banda de veredicto única --- */}
          <div className={`p-3 rounded-control border flex items-center gap-3 ${
            cabeTransferencia ? 'bg-success-light border-success/50' : 'bg-danger-light border-danger/50'
          }`}>
            <div className={`w-2 h-2 rounded-full ${cabeTransferencia ? 'bg-success-600' : 'bg-danger-600'}`} />
            <span className={`text-sm font-medium ${cabeTransferencia ? 'text-success-800' : 'text-danger-800'}`}>
              {cabeTransferencia
                ? `La transferencia cabe en el destino (peso: ${pctOcupacionPesoTras.toFixed(0)} %, volumen: ${pctOcupacionVolTras.toFixed(0)} % ocupado).`
                : `No cabe: excede la capacidad del destino. Ajusta la cantidad o elige otra ubicación.`}
            </span>
          </div>
        </Section>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            disabled={submitting || loading || !itemSeleccionado || cantNum <= 0 || excedeCapacidad}
          >
            {submitting ? 'Validando y guardando...' : 'Confirmar reubicación'}
          </Button>
        </div>
      </form>
    </div>
  );
}