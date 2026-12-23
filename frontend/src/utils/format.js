const volumeFormatter = new Intl.NumberFormat('es-PY', {
  maximumFractionDigits: 3,
});

const weightFormatter = new Intl.NumberFormat('es-PY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const aNumero = (valor) => {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
};

export function formatVolume(valor) {
  const numero = aNumero(valor);
  if (numero === null) return '—';
  if (numero > 0 && numero < 0.001) return '< 0,001';
  return volumeFormatter.format(numero);
}

export function formatWeight(valor) {
  const numero = aNumero(valor);
  if (numero === null) return '—';
  return weightFormatter.format(numero);
}
