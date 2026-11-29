// Series de tendencia: azules (ingresos), naranjas (egresos) y grises (stock).
const SERIES = {
  ingresos: {
    heights: [10, 16, 13, 22, 26],
    colors: ['#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'],
    width: 5,
    gap: 3,
  },
  egresos: {
    heights: [14, 10, 19, 16, 24],
    colors: ['#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c'],
    width: 5,
    gap: 3,
  },
  stock: {
    heights: [12, 18, 14, 21, 25],
    colors: ['#d1d5db', '#9ca3af', '#6b7280', '#4b5563', '#374151'],
    width: 5,
    gap: 3,
  },
};

export function MiniBars({ tone = 'ingresos', className = '' }) {
  const serie = SERIES[tone];

  if (!serie) return null;

  return (
    <div
      className={`flex items-end ${className}`}
      style={{ height: 26, gap: serie.gap }}
      aria-hidden="true"
    >
      {serie.heights.map((altura, i) => (
        <span
          key={i}
          style={{
            display: 'inline-block',
            width: serie.width,
            height: altura,
            background: serie.colors[i],
          }}
        />
      ))}
    </div>
  );
}
