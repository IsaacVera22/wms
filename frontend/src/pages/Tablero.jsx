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
import { formatVolume, formatWeight } from '../utils/format';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inicioDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sumarDias = (d, dias) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);

const EPS_RESERVA = 0.000001;

const fmtEntero = (n) =>
  n == null ? '—' : Number(n).toLocaleString('es-PY', { maximumFractionDigits: 0 });
const fmtPorcentaje = (n) => {
  if (n == null) return '—';
  const numero = Number(n);
  if (!Number.isFinite(numero)) return '—';
  return `${numero.toLocaleString('es-PY', { maximumFractionDigits: 1 })}%`;
};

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
      <p className="text-xs text-muted">unidades · {formatVolume(datos?.volumen ?? null)} m³</p>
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

function ColumnaStock({
  titulo,
  unidad,
  stock,
  ocupado,
  capacidad,
  libre,
  pct,
  reservado,
  formato,
  colorBarra,
}) {
  const porcentaje = Number(pct) || 0;
  const ancho = Math.max(0, Math.min(100, porcentaje));
  const color = porcentaje >= 90 ? 'bg-danger' : porcentaje >= 75 ? 'bg-warning' : colorBarra;
  const mostrarReserva = Number(reservado) > EPS_RESERVA;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="kpi-label">{titulo}</p>
        <p className="text-sm font-semibold tabular-nums">Ocupación: {fmtPorcentaje(pct)}</p>
      </div>
      <p className="mt-2 text-xs text-muted">Stock actual</p>
      <p className="kpi-value">
        {formato(stock)}
        <span className="ml-1 text-sm font-normal text-muted">{unidad}</span>
      </p>

      <div
        className="mt-3 h-3 rounded-full bg-surface-alt overflow-hidden"
        role="progressbar"
        aria-label={`Ocupación de ${titulo.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ancho)}
      >
        <div className={`h-full rounded-full ${color}`} style={{ width: `${ancho}%` }} />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
        <span>
          Ocupado:{' '}
          <span className="font-medium text-app-text tabular-nums">
            {formato(ocupado)} / {formato(capacidad)} {unidad}
          </span>
        </span>
        <span className="text-success">
          Libre: <span className="tabular-nums">{formato(libre)} {unidad}</span>
        </span>
      </div>

      {mostrarReserva && (
        <p className="mt-1.5 text-xs text-muted">
          Reservado en egresos pendientes:{' '}
          <span className="font-medium text-app-text tabular-nums">
            {formato(reservado)} {unidad}
          </span>
        </p>
      )}
    </div>
  );
}

function TarjetaStock({ datos, ocupacion }) {
  const reservadoM3 = Math.max((Number(ocupacion?.ocupadoM3) || 0) - (Number(datos?.volumen) || 0), 0);
  const reservadoKg = Math.max((Number(ocupacion?.ocupadoKg) || 0) - (Number(datos?.peso) || 0), 0);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1.5 rounded-control bg-primary-light text-primary-text">
            <Boxes className="w-4 h-4" />
          </span>
          <p className="text-sm font-semibold truncate">Stock actual</p>
        </div>
        <MiniBars tone="stock" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <ColumnaStock
          titulo="Volumen"
          unidad="m³"
          stock={datos?.volumen}
          ocupado={ocupacion?.ocupadoM3}
          capacidad={ocupacion?.capacidadM3}
          libre={ocupacion?.libreM3}
          pct={ocupacion?.volumenPct}
          reservado={reservadoM3}
          formato={formatVolume}
          colorBarra="bg-primary"
        />
        <ColumnaStock
          titulo="Peso"
          unidad="kg"
          stock={datos?.peso}
          ocupado={ocupacion?.ocupadoKg}
          capacidad={ocupacion?.capacidadKg}
          libre={ocupacion?.libreKg}
          pct={ocupacion?.pesoPct}
          reservado={reservadoKg}
          formato={formatWeight}
          colorBarra="bg-info"
        />
      </div>

      <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <p className="text-sm text-muted">
          Unidades:{' '}
          <span className="font-medium text-app-text tabular-nums">
            {fmtEntero(datos?.cantidad ?? null)}
          </span>
        </p>
        <p className="text-xs text-muted">La ocupación incluye Cuarentena y reservas pendientes.</p>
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
          inventario, ubicacionesRes,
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
          api.get('/almacenamiento/ubicaciones'),
        ]);

        if (cancelado) return;

        const totalesInv = inventario.data?.totales || {};
        const ubicaciones = Array.isArray(ubicacionesRes.data) ? ubicacionesRes.data : [];
        const sumarUbicaciones = (campo) =>
          ubicaciones.reduce((acc, ubicacion) => acc + (Number(ubicacion[campo]) || 0), 0);
        const ocupadoM3 = sumarUbicaciones('ocupado_m3');
        const capacidadM3 = sumarUbicaciones('capacidad_m3');
        const libreM3 = sumarUbicaciones('disponible_m3');
        const ocupadoKg = sumarUbicaciones('ocupado_kg');
        const capacidadKg = sumarUbicaciones('capacidad_kg');
        const libreKg = sumarUbicaciones('disponible_kg');

        setDatos({
          ocupacion: {
            ocupadoM3,
            capacidadM3,
            libreM3,
            ocupadoKg,
            capacidadKg,
            libreKg,
            volumenPct: capacidadM3 > 0 ? (ocupadoM3 / capacidadM3) * 100 : 0,
            pesoPct: capacidadKg > 0 ? (ocupadoKg / capacidadKg) * 100 : 0,
          },
          stock: {
            cantidad: Number(totalesInv.cantidad) || 0,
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

      <TarjetaStock datos={datos?.stock} ocupacion={datos?.ocupacion} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
