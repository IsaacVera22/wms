import { useState, useEffect } from 'react';
import { ArrowDownLeft, Save, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Section } from '../components/ui/Section';
import api from '../api/axios';
import IngresoHeaderForm from '../components/ingresos/IngresoHeaderForm';
import IngresoItemsTable from '../components/ingresos/IngresoItemsTable';
import CapacityMetric from '../components/ui/CapacityMetric';

export default function Ingresos() {
  const [loading, setLoading] = useState(false);

  const [entidades, setEntidades] = useState([]);
  const [vehiculos, setVehiculos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cuarentenaUb, setCuarentenaUb] = useState(null);
  const [cuarentenaTotales, setCuarentenaTotales] = useState({ peso_kg: 0, volumen_m3: 0 });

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
        const [resEnt, resVeh, resProd, resUbic] = await Promise.all([
          api.get('/maestros/entidades', { params: {solo_activas: true} }),
          api.get('/maestros/vehiculos'),
          api.get('/maestros/productos'),
          api.get('/almacenamiento/ubicaciones')
        ]);
        setEntidades(resEnt.data);
        setVehiculos(resVeh.data);
        setProductos(resProd.data);
        const ubicaciones = Array.isArray(resUbic.data) ? resUbic.data : [];
        const cuar = ubicaciones.find((u) => u.es_cuarentena) || null;
        setCuarentenaUb(cuar);
        if (cuar) {
          try {
            const resInv = await api.get('/almacenamiento/inventario', { params: { ubicacion_id: cuar.id } });
            setCuarentenaTotales(resInv.data?.totales || { peso_kg: 0, volumen_m3: 0 });
          } catch {
            setCuarentenaTotales({ peso_kg: 0, volumen_m3: 0 });
          }
        }
      } catch (err) {
        console.error("Error al cargar maestros:", err);
      }
    };
    cargarMaestros();
  }, []);
  
  const handleHeaderChange = (e) => {
    const { name, value } = e.target;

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
      return updated
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.proveedor_id) {
      alert("Debes seleccionar un proveedor.")
      return;
    }

    if (!formData.modalidad_ingreso) {
      alert("Debes seleccionar la modalidad de ingreso.")
      return;
    }

    if (detalles.length === 0) {
      alert("Debes agregar al menos un producto al detalle.")
      return;
    }

    const payload = {
      ...formData,
      proveedor_id: Number(formData.proveedor_id),
      empresa_transporte_id: formData.empresa_transporte_id ? Number(formData.empresa_transporte_id) : null,
      chofer_id: formData.chofer_id ? Number(formData.chofer_id) : null,
      vehiculo_id: formData.vehiculo_id ? Number(formData.vehiculo_id) : null,
      
      // El código y la descripción vienen del maestro de productos; el lote es opcional
      detalles: detalles.map(d => ({
        producto_id: d.producto_id,
        cantidad: d.cantidad,
        lote: d.lote || null
      }))
    };

    try {
      setLoading(true);
      await api.post('/ingresos', payload);

      alert("Ingreso registrado con exito! Mercaderia enviada a Cuarentena.");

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
      alert(err.response?.data?.detail || "Error al registrar el ingreso.");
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
          // type="submit" envía el formulario aunque el botón esté dentro del PageHeader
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
        productos={productos}
        detalles={detalles}
        setDetalles={setDetalles}
      />

      {cuarentenaUb && (
        <Section title="Capacidad de destino (cuarentena)">
          <CapacityMetric
            titulo="Capacidad de cuarentena"
            nombreContenedor={cuarentenaUb.codigo_ubicacion}
            capacidadPeso={cuarentenaUb.capacidad_peso_kg}
            capacidadVol={cuarentenaUb.capacidad_volumen_m3}
            ocupadoPeso={cuarentenaTotales.peso_kg}
            ocupadoVol={cuarentenaTotales.volumen_m3}
            aMoverPeso={detalles.reduce((a, c) => a + (c.peso_total_kg || 0), 0)}
            aMoverVol={detalles.reduce((a, c) => a + (c.volumen_total_m3 || 0), 0)}
          />
        </Section>
      )}
    </form>
  );
}