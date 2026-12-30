export const EPS_RESERVA = 0.000001;

export function sumarUbicaciones(ubicaciones, campo) {
  return ubicaciones.reduce((acc, ubicacion) => acc + (Number(ubicacion[campo]) || 0), 0);
}

export function calcularOcupacion(ubicaciones) {
  const lista = Array.isArray(ubicaciones) ? ubicaciones : [];
  const sumar = (campo) => sumarUbicaciones(lista, campo);

  const ocupadoM3 = sumar('ocupado_m3');
  const capacidadM3 = sumar('capacidad_m3');
  const libreM3 = sumar('disponible_m3');
  const ocupadoKg = sumar('ocupado_kg');
  const capacidadKg = sumar('capacidad_kg');
  const libreKg = sumar('disponible_kg');

  return {
    ocupadoM3,
    capacidadM3,
    libreM3,
    ocupadoKg,
    capacidadKg,
    libreKg,
    volumenPct: capacidadM3 > 0 ? (ocupadoM3 / capacidadM3) * 100 : 0,
    pesoPct: capacidadKg > 0 ? (ocupadoKg / capacidadKg) * 100 : 0,
  };
}
