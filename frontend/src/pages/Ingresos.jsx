import { useState, useEffect } from 'react';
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
  const [productos, setProductos] = useState([]);

  const [formData, setFormData] = useState({
    proveedor_id: '',
    empresa_transporte_id: '',
    chofer_id: '',
    vehiculo_id: '',
    modalidad_ingreso: '',
    orden_compra: '',
    nro_factura: '',
    nro_remision: '',
    guia_transporte: '',
    despacho: '',
    nro_contenedor: ''
  });

  const [detalles, setDetalles] = useState([]);

  useEffect(() => {
    const cargarMaestros = async () => {
      try {
        const [resEnt, resVeh, resProd] = await Promise.allSettled([
          api.get('/maestros/entidades', { params: { solo_activas: true } }),
          api.get('/maestros/vehiculos'),
          api.get('/maestros/productos', { params: { solo_con_stock: true } }).catch(() => api.get('/maestros/productos')),
        ]);
        if (resEnt.status === 'fulfilled') setEntidades(resEnt.value.data);
        if (resVeh.status === 'fulfilled') setVehiculos(resVeh.value.data);
        if (resProd.status === 'fulfilled') setProductos(resProd.value.data);
        if (resEnt.status === 'rejected' || resVeh.status === 'rejected' || resProd.status === 'rejected') {
          console.error('Error al cargar maestros:', resEnt.reason || resVeh.reason || resProd.reason);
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

    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'modalidad_ingreso') {
        if (value === 'compra_local') {
          updated.guia_transporte = '';
          updated.despacho = '';
          updated.nro_contenedor = '';
        } else if (value === 'importacion') {
          updated.nro_remision = '';
        }
      }
      return updated;
    });
  };

  // Productos que pertenecen al proveedor seleccionado
  const productosDelProveedor = formData.proveedor_id
    ? productos.filter(
        p => String(p.proveedor_id ?? p.proveedor?.id) === String(formData.proveedor_id)
      )
    : [];

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.proveedor_id) {
      alert('Debes seleccionar un proveedor.');
      return;
    }
    if (!formData.modalidad_ingreso) {
      alert('Debes seleccionar la modalidad de ingreso.');
      return;
    }
    if (detalles.length === 0) {
      alert('Debes agregar al menos un producto al detalle.');
      return;
    }

    const payload = {
      ...formData,
      proveedor_id: Number(formData.proveedor_id),
      empresa_transporte_id: formData.empresa_transporte_id ? Number(formData.empresa_transporte_id) : null,
      chofer_id: formData.chofer_id ? Number(formData.chofer_id) : null,
      vehiculo_id: formData.vehiculo_id ? Number(formData.vehiculo_id) : null,
      detalles: detalles.map(d => ({
        producto_id: d.producto_id,
        cantidad: d.cantidad,
        lote: d.lote || null,
      })),
    };

    try {
      setLoading(true);
      await api.post('/ingresos', payload);

      alert('Ingreso registrado con éxito. Mercadería enviada a Cuarentena.');

      setFormData({
        proveedor_id: '',
        empresa_transporte_id: '',
        chofer_id: '',
        vehiculo_id: '',
        modalidad_ingreso: '',
        orden_compra: '',
        nro_factura: '',
        nro_remision: '',
        guia_transporte: '',
        despacho: '',
        nro_contenedor: '',
      });
      setDetalles([]);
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
        description="Registra la entrada de stock local o importación."
        actions={
          <Button type="submit" variant="primary" disabled={loading}>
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
        productos={productosDelProveedor}
        proveedorId={formData.proveedor_id}
        detalles={detalles}
        setDetalles={setDetalles}
      />
    </form>
  );
}