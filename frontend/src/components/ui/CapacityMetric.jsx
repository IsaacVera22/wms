import { Scale } from 'lucide-react';

const fmt = (v, dec) => {
  if (v === null || v === undefined) return '∞';
  if (!isFinite(v)) return '∞';
  return Number(v).toFixed(dec);
};

function Celda({ label, peso, vol }) {
  return (
    <div className="p-2 bg-surface border border-border rounded-control">
      <span className="block text-[10px] text-muted mb-1">{label}</span>
      <span className="block text-xs font-medium text-[#1d4ed8]">{fmt(peso, 2)} kg</span>
      <span className="block text-xs font-medium text-[#b45309]">{fmt(vol, 4)} m³</span>
    </div>
  );
}

export default function CapacityMetric({
  titulo = 'Capacidad',
  nombreContenedor,
  capacidadPeso,
  capacidadVol,
  ocupadoPeso = 0,
  ocupadoVol = 0,
  aMoverPeso = 0,
  aMoverVol = 0,
  className = '',
}) {
  const capP = capacidadPeso != null && Number(capacidadPeso) > 0 ? Number(capacidadPeso) : null;
  const capV = capacidadVol != null && Number(capacidadVol) > 0 ? Number(capacidadVol) : null;
  const occP = Number(ocupadoPeso || 0);
  const occV = Number(ocupadoVol || 0);
  const moveP = Number(aMoverPeso || 0);
  const moveV = Number(aMoverVol || 0);
  const restP = capP == null ? Infinity : Math.max(0, capP - occP);
  const restV = capV == null ? Infinity : Math.max(0, capV - occV);
  const projP = capP == null ? Infinity : Math.max(0, capP - (occP + moveP));
  const projV = capV == null ? Infinity : Math.max(0, capV - (occV + moveV));
  const cabe = (capP == null || moveP <= restP) && (capV == null || moveV <= restV);

  return (
    <div className={`p-3 border rounded-control bg-surface ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-text">
          <Scale className="w-3.5 h-3.5" />
          {titulo}{nombreContenedor ? ` · ${nombreContenedor}` : ''}
        </span>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-control ${cabe ? 'bg-success-light text-success' : 'bg-danger-light text-danger'}`}>
          {cabe ? 'Cabe' : 'No cabe'}
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Celda label="A mover" peso={moveP} vol={moveV} />
        <Celda label="Capacidad" peso={capP} vol={capV} />
        <Celda label="Ocupado" peso={occP} vol={occV} />
        <Celda label="Tras mover" peso={projP} vol={projV} />
      </div>
    </div>
  );
}
