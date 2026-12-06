import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import api from '../api/axios';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { MiniBars } from '../components/ui/MiniBars';
import { Alert } from '../components/ui/Alert';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sumarDias = (d, dias) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);

const fmtEntero = (n) =>
  n == null ? '—' : Number(n).toLocaleString('es-PY', { maximumFractionDigits: 0 });
const fmtDecimal = (n) =>
  n == null ? '—' : Number(n).toLocaleString('es-PY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function totalesReporte(url, desdeKey, hastaKey, desde, hasta) {
  const res = await api.get(url, {
    params: { [desdeKey]: desde, [hastaKey]: hasta, page: 1, page_size: 1 },
  });
  const t = res.data?.totales || {};
  return {
    cantidad: Number(t.cantidad) || 0,
    volumen: Number(t.volumen) || 0,
    peso: Number(t.peso) || 0,
  };
}

function Variacion({ actual, anterior }) {
  if (anterior == null) return <span className="text-xs text-muted">—</span>;
  if (anterior === 0) {
    if (actual === 0) return <span className="text-xs font-medium text-muted">0%</span>;
    return <span className="text-xs font-medium text-success">nuevo</span>;
  }
  const pct = ((actual - anterior) / anterior) * 100;
  const sube = pct >= 0;
  const Icon = sube ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${sube ? 'text-success' : 'text-danger'}`}>
      <Icon className="w-3 h-3" />
      {sube ? '+' : ''}{pct.toFixed(0)}%
    </span>
  );
}

function Periodo({ etiqueta, datos, anterior, comparacion }) {
  return (
    <div className="min-w-0">
      <p className="kpi-label">{etiqueta}</p>
      <p className="kpi-value">{fmtEntero(datos?.cantidad ?? null)}</p>
      <p className="text-xs text-muted">unidades · {fmtDecimal(datos?.volumen ?? null)} m³</p>
      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
        <Variacion actual={datos?.cantidad ?? null} anterior={anterior?.cantidad ?? null} />
        <span>{comparacion}</span>
      </p>
    </div>
  );
}

function TarjetaMovimiento({ titulo, tone, icon: Icon, iconClass, datos }) {
  return (
    <Card className="p-3.5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`p-1.5 rounded-control ${iconClass}`}>
            <Icon className="w-4 h-4" />
          </span>
          <p className="text-sm font-semibold truncate">{titulo}</p>
        </div>
        <MiniBars tone={tone} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Periodo etiqueta="Hoy" datos={datos?.hoy} anterior={datos?.ayer} comparacion="vs ayer" />
        <Periodo etiqueta="Mes" datos={datos?.mes} anterior={datos?.mesAnterior} comparacion="vs mes ant." />
      </div>
    </Card>
  );
}

function TarjetaStock({ datos }) {
  return (
    <Card className="p-3.5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1.5 rounded-control bg-primary-light text-primary-text">
            <Boxes className="w-4 h-4" />
          </span>
          <p className="text-sm font-semibold truncate">Stock en depósito</p>
        </div>
        <MiniBars tone="stock" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="kpi-label">Volumen</p>
          <p className="kpi-value">{fmtDecimal(datos?.volumen ?? null)}</p>
          <p className="text-xs text-muted">m³</p>
        </div>
        <div>
          <p className="kpi-label">Peso</p>
          <p className="kpi-value">{fmtDecimal(datos?.peso ?? null)}</p>
          <p className="text-xs text-muted">kg</p>
        </div>
      </div>
    </Card>
  );
}

export default function Tablero() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelado = false;

    const cargar = async () => {
      try {
        const hoy = new Date();
        const inicioHoy = inicioDia(hoy);
        const ayer = sumarDias(inicioHoy, -1);
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

        const inicioMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        const ultimoDiaMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth(), 0).getDate();
        const finMesAnterior = new Date(
          hoy.getFullYear(),
          hoy.getMonth() - 1,
          Math.min(hoy.getDate(), ultimoDiaMesAnterior)
        );

        const [
          ingHoy, ingAyer, ingMes, ingMesAnterior,
          egrHoy, egrAyer, egrMes, egrMesAnterior,
          inventario,
        ] = await Promise.all([
          totalesReporte('/ingresos/reporte', 'fecha_desde', 'fecha_hasta', ymd(inicioHoy), ymd(inicioHoy)),
          totalesReporte('/ingresos/reporte', 'fecha_desde', 'fecha_hasta', ymd(ayer), ymd(ayer)),
          totalesReporte('/ingresos/reporte', 'fecha_desde', 'fecha_hasta', ymd(inicioMes), ymd(inicioHoy)),
          totalesReporte('/ingresos/reporte', 'fecha_desde', 'fecha_hasta', ymd(inicioMesAnterior), ymd(finMesAnterior)),
          totalesReporte('/egresos/reporte', 'creacion_desde', 'creacion_hasta', ymd(inicioHoy), ymd(inicioHoy)),
          totalesReporte('/egresos/reporte', 'creacion_desde', 'creacion_hasta', ymd(ayer), ymd(ayer)),
          totalesReporte('/egresos/reporte', 'creacion_desde', 'creacion_hasta', ymd(inicioMes), ymd(inicioHoy)),
          totalesReporte('/egresos/reporte', 'creacion_desde', 'creacion_hasta', ymd(inicioMesAnterior), ymd(finMesAnterior)),
          api.get('/almacenamiento/inventario', { params: { page: 1, page_size: 1 } }),
        ]);

        if (cancelado) return;

        const totalesInv = inventario.data?.totales || {};
        setDatos({
          stock: {
            volumen: Number(totalesInv.volumen_m3) || 0,
            peso: Number(totalesInv.peso_kg) || 0,
          },
          ingresos: { hoy: ingHoy, ayer: ingAyer, mes: ingMes, mesAnterior: ingMesAnterior },
          egresos: { hoy: egrHoy, ayer: egrAyer, mes: egrMes, mesAnterior: egrMesAnterior },
        });
      } catch (err) {
        console.error('Error al cargar el tablero:', err);
        if (!cancelado) setError('No se pudieron cargar los indicadores del tablero.');
      }
    };

    cargar();
    return () => { cancelado = true; };
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Boxes}
        title="Tablero"
        description="Resumen general de la operación del depósito."
      />

      <Alert>{error}</Alert>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <TarjetaStock datos={datos?.stock} />

        <TarjetaMovimiento
          titulo="Ingresos"
          tone="ingresos"
          icon={ArrowDownToLine}
          iconClass="bg-info-light text-info"
          datos={datos?.ingresos}
        />

        <TarjetaMovimiento
          titulo="Egresos"
          tone="egresos"
          icon={ArrowUpFromLine}
          iconClass="bg-danger-light text-danger"
          datos={datos?.egresos}
        />
      </div>
    </div>
  );
}
