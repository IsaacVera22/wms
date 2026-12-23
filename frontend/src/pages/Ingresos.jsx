import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, Save, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import api from '../api/axios';
import { obtenerMensajeError } from '../utils/apiError';
import { formatVolume, formatWeight } from '../utils/format';
import IngresoHeaderForm from '../components/ingresos/IngresoHeaderForm';
import IngresoItemsTable from '../components/ingresos/IngresoItemsTable';

const TOLERANCIA_M3 = 0.000001;
const TOLERANCIA_KG = 0.005;

const sumarTotales = (detalles = []) => detalles.reduce((acc, detalle) => ({
  m3: acc.m3 + (Number(detalle.volumen_total_m3) || 0),
  kg: acc.kg + (Number(detalle.peso_total_kg) || 0),
}), { m3: 0, kg: 0 });

const evaluarCapacidad = (capacidad, totalM3, totalKg) => {
  if (!capacidad) {
    return { excedeM3: false, excedeKg: false, excedeCapacidad: false, mensaje: '' };
  }

  const disponibleM3 = Number(capacidad.disponible_m3) || 0;
  const disponibleKg = Number(capacidad.disponible_kg) || 0;
  const excedeM3 = totalM3 > disponibleM3 + TOLERANCIA_M3;
  const excedeKg = totalKg > disponibleKg + TOLERANCIA_KG;
  const partes = [];

  if (excedeM3) {
    partes.push(`Volumen: se requieren ${formatVolume(totalM3)} m³ y hay disponibles ${formatVolume(disponibleM3)} m³`);
  }
  if (excedeKg) {
    partes.push(`Peso: se requieren ${formatWeight(totalKg)} kg y hay disponibles ${formatWeight(disponibleKg)} kg`);
  }

  const codigo = capacidad.codigo_ubicacion || 'CUARENTENA-0-0';
  return {
    excedeM3,
    excedeKg,
    excedeCapacidad: excedeM3 || excedeKg,
    mensaje: partes.length > 0 ? `Capacidad insuficiente en ${codigo}. ${partes.join('. ')}.` : '',
  };
};

export default function Ingresos() {
  const [loading, setLoading] = useState(false);
  const [capacidadCuarentena, setCapacidadCuarentena] = useState(null);
  const [cargandoCapacidad, setCargandoCapacidad] = useState(false);
  const [capacidadError, setCapacidadError] = useState('');

  const [entidades, setEntidades] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [cargandoMaestros, setCargandoMaestros] = useState(true);
  const [itemsValidos, setItemsValidos] = useState(false);
  const itemsRef = useRef(null);
  const [documentoError, setDocumentoError] = useState(false);

  const [formData, setFormData] = useState({
    proveedor_id: '',
    empresa_transporte_id: '',
    chofer_id: '',
    vehiculo_id: '',
    nro_factura: '',
    nro_remision: ''
  });

  const [detalles, setDetalles] = useState([]);

  const cargarCapacidad = useCallback(async () => {
    setCargandoCapacidad(true);
    setCapacidadError('');
    try {
      const res = await api.get('/ingresos/cuarentena/capacidad');
      setCapacidadCuarentena(res.data);
    } catch {
      setCapacidadError('No se pudo consultar la capacidad disponible de cuarentena.');
    } finally {
      setCargandoCapacidad(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(cargarCapacidad);
  }, [cargarCapacidad]);

  useEffect(() => {
    const cargarMaestros = async () => {
      try {
        const [resEnt, resVeh] = await Promise.allSettled([
          api.get('/maestros/entidades', { params: { solo_activas: true } }),
          api.get('/maestros/vehiculos'),
        ]);
        if (resEnt.status === 'fulfilled') setEntidades(resEnt.value.data);
        if (resVeh.status === 'fulfilled') setVehiculos(resVeh.value.data);
        if (resEnt.status === 'rejected' || resVeh.status === 'rejected') {
          console.error('Error al cargar maestros:', resEnt.reason || resVeh.reason);
        }
      } catch (err) {
        console.error('Error al cargar maestros:', err);
      } finally {
        setCargandoMaestros(false);
      }
    };
    cargarMaestros();
  }, []);

  const handleHeaderChange = (e) => {
    const { name, value } = e.target;

    // ⚠️ Si cambia el proveedor, los ítems actuales dejan de ser válidos.
    if (name === 'proveedor_id' && value !== formData.proveedor_id && detalles.length > 0) {
      const confirmar = window.confirm(
        'Al cambiar de proveedor se eliminarán los ítems agregados. ¿Continuar?'
      );
      if (!confirmar) return;
      setDetalles([]);
    }

    setFormData(prev => ({ ...prev, [name]: value }));

    if ((name === 'nro_factura' || name === 'nro_remision') && value.trim()) {
      setDocumentoError(false);
    }
  };

  const totales = sumarTotales(detalles);
  const evaluacionCapacidad = evaluarCapacidad(capacidadCuarentena, totales.m3, totales.kg);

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
      alert('Debes agregar al menos un producto al detalle.');
      return;
    }
    if (!validosAhora) {
      alert('Corrige los códigos o cantidades marcados antes de guardar.');
      return;
    }

    const totalesAGuardar = sumarTotales(detallesAGuardar);
    const evaluacionAGuardar = evaluarCapacidad(capacidadCuarentena, totalesAGuardar.m3, totalesAGuardar.kg);
    if (evaluacionAGuardar.excedeCapacidad) {
      alert(evaluacionAGuardar.mensaje);
      return;
    }

    const payload = {
      ...formData,
      proveedor_id: Number(formData.proveedor_id),
      empresa_transporte_id: formData.empresa_transporte_id ? Number(formData.empresa_transporte_id) : null,
      chofer_id: formData.chofer_id ? Number(formData.chofer_id) : null,
      vehiculo_id: formData.vehiculo_id ? Number(formData.vehiculo_id) : null,
      detalles: detallesAGuardar.map(d => ({
        producto_id: d.producto_id,
        cantidad: d.cantidad,
      })),
    };

    try {
      setLoading(true);
      await api.post('/ingresos', payload);

      alert('Ingreso registrado con éxito. Mercadería enviada a CUARENTENA-0-0.');

      setFormData({
        proveedor_id: '',
        empresa_transporte_id: '',
        chofer_id: '',
        vehiculo_id: '',
        nro_factura: '',
        nro_remision: '',
      });
      setDetalles([]);
      setItemsValidos(false);
      setDocumentoError(false);
      await cargarCapacidad();
    } catch (err) {
      console.error(err);
      alert(obtenerMensajeError(err, 'Error al registrar el ingreso.'));
      cargarCapacidad();
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-12">
      <PageHeader
        icon={ArrowDownLeft}
        title="Recepción de mercadería (inbound)"
        description="Registra la entrada de stock."
        actions={
          <Button
            type="submit"
            variant="primary"
            disabled={loading || !itemsValidos || evaluacionCapacidad.excedeCapacidad}
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Guardar recepción
          </Button>
        }
      />

      <IngresoHeaderForm
        formData={formData}
        onChange={handleHeaderChange}
        entidades={entidades}
        vehiculos={vehiculos}
        documentoError={documentoError}
        cargandoOpciones={cargandoMaestros}
      />

      <div className="p-3 bg-surface-alt rounded-control text-sm space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-primary-text">
            Capacidad de {capacidadCuarentena?.codigo_ubicacion || 'CUARENTENA-0-0'}
          </span>
          {cargandoCapacidad && <span className="text-muted">Actualizando…</span>}
        </div>

        {capacidadError ? (
          <Alert>{capacidadError}</Alert>
        ) : capacidadCuarentena ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-muted">
            <p>
              Volumen: ocupado <span className="font-medium text-app-text">{formatVolume(capacidadCuarentena.ocupado_m3)} m³</span>
              {' '}/ capacidad <span className="font-medium text-app-text">{formatVolume(capacidadCuarentena.capacidad_m3)} m³</span>
              {' '}· libre <span className="font-medium text-success">{formatVolume(capacidadCuarentena.disponible_m3)} m³</span>
            </p>
            <p>
              Peso: ocupado <span className="font-medium text-app-text">{formatWeight(capacidadCuarentena.ocupado_kg)} kg</span>
              {' '}/ capacidad <span className="font-medium text-app-text">{formatWeight(capacidadCuarentena.capacidad_kg)} kg</span>
              {' '}· libre <span className="font-medium text-success">{formatWeight(capacidadCuarentena.disponible_kg)} kg</span>
            </p>
            <p>
              Ingreso actual: <span className="font-medium text-app-text">{formatVolume(totales.m3)} m³</span>
              {' '}/ <span className="font-medium text-app-text">{formatWeight(totales.kg)} kg</span>
            </p>
          </div>
        ) : (
          <p className="text-muted">Cargando capacidad de cuarentena…</p>
        )}

        {evaluacionCapacidad.excedeCapacidad && (
          <Alert>{evaluacionCapacidad.mensaje}</Alert>
        )}
      </div>

      <IngresoItemsTable
        ref={itemsRef}
        proveedorId={formData.proveedor_id}
        setDetalles={setDetalles}
        onValidChange={setItemsValidos}
      />
    </form>
  );
}