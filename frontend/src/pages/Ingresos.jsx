import { useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, Save, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import api from '../api/axios';
import IngresoHeaderForm from '../components/ingresos/IngresoHeaderForm';
import IngresoItemsTable from '../components/ingresos/IngresoItemsTable';

export default function Ingresos() {
  const [loading, setLoading] = useState(false);

  const [entidades, setEntidades] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [itemsValidos, setItemsValidos] = useState(false);
  const itemsRef = useRef(null);

  const [formData, setFormData] = useState({
    proveedor_id: '',
    empresa_transporte_id: '',
    chofer_id: '',
    vehiculo_id: '',
    nro_factura: '',
    nro_remision: ''
  });

  const [detalles, setDetalles] = useState([]);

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
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.proveedor_id) {
      alert('Debes seleccionar un proveedor.');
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
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.detail || 'Error al registrar el ingreso.');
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
          <Button type="submit" variant="primary" disabled={loading || !itemsValidos}>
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
      />

      <IngresoItemsTable
        ref={itemsRef}
        proveedorId={formData.proveedor_id}
        setDetalles={setDetalles}
        onValidChange={setItemsValidos}
      />
    </form>
  );
}