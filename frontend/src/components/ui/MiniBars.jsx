// Series de tendencia: azules (ingresos), naranjas (egresos) y grises (stock).
const SERIES = {
  ingresos: {
    heights: [10, 16, 13, 22, 26],
    colors: [
      'color-mix(in srgb, var(--color-info) 20%, white)',
      'color-mix(in srgb, var(--color-info) 40%, white)',
      'color-mix(in srgb, var(--color-info) 60%, white)',
      'color-mix(in srgb, var(--color-info) 80%, white)',
      'var(--color-info)',
    ],
    width: 5,
    gap: 3,
  },
  egresos: {
    heights: [14, 10, 19, 16, 24],
    colors: [
      'color-mix(in srgb, var(--color-accent-2) 20%, white)',
      'color-mix(in srgb, var(--color-accent-2) 40%, white)',
      'color-mix(in srgb, var(--color-accent-2) 60%, white)',
      'color-mix(in srgb, var(--color-accent-2) 80%, white)',
      'var(--color-accent-2)',
    ],
    width: 5,
    gap: 3,
  },
  stock: {
    heights: [12, 18, 14, 21, 25],
    colors: [
      'color-mix(in srgb, var(--text-muted) 20%, white)',
      'color-mix(in srgb, var(--text-muted) 40%, white)',
      'color-mix(in srgb, var(--text-muted) 60%, white)',
      'color-mix(in srgb, var(--text-muted) 80%, white)',
      'var(--text-muted)',
    ],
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
