import { describe, expect, it } from 'vitest';
import { EPS_RESERVA, calcularOcupacion, sumarUbicaciones } from './tablero';

describe('EPS_RESERVA', () => {
  it('es un umbral positivo y pequeno', () => {
    expect(EPS_RESERVA).toBeGreaterThan(0);
    expect(EPS_RESERVA).toBeLessThan(0.001);
  });
});

describe('sumarUbicaciones', () => {
  it('suma valores numericos y strings numericos', () => {
    const ubicaciones = [
      { capacidad_m3: '40' },
      { capacidad_m3: 60 },
      { capacidad_m3: 12.5 },
    ];

    expect(sumarUbicaciones(ubicaciones, 'capacidad_m3')).toBe(112.5);
  });

  it('trata como cero campos ausentes, nulos o invalidos', () => {
    const ubicaciones = [
      { capacidad_m3: null },
      { capacidad_m3: undefined },
      {},
      { capacidad_m3: 'sin-dato' },
      { capacidad_m3: 10 },
    ];

    expect(sumarUbicaciones(ubicaciones, 'capacidad_m3')).toBe(10);
    expect(sumarUbicaciones([], 'capacidad_m3')).toBe(0);
  });
});

describe('calcularOcupacion', () => {
  it('agrega volumen y peso de todas las ubicaciones', () => {
    const ubicaciones = [
      {
        ocupado_m3: '10',
        capacidad_m3: '40',
        disponible_m3: '30',
        ocupado_kg: 100,
        capacidad_kg: 500,
        disponible_kg: 400,
      },
      {
        ocupado_m3: 5,
        capacidad_m3: 60,
        disponible_m3: 55,
        ocupado_kg: 50,
        capacidad_kg: 500,
        disponible_kg: 450,
      },
    ];

    expect(calcularOcupacion(ubicaciones)).toEqual({
      ocupadoM3: 15,
      capacidadM3: 100,
      libreM3: 85,
      ocupadoKg: 150,
      capacidadKg: 1000,
      libreKg: 850,
      volumenPct: 15,
      pesoPct: 15,
    });
  });

  it('calcula porcentajes con ubicaciones parciales o incompletas', () => {
    const ocupacion = calcularOcupacion([
      { ocupado_m3: 25, capacidad_m3: 100 },
      {},
    ]);

    expect(ocupacion.ocupadoM3).toBe(25);
    expect(ocupacion.capacidadM3).toBe(100);
    expect(ocupacion.volumenPct).toBe(25);
    expect(ocupacion.pesoPct).toBe(0);
  });

  it('evita divisiones por cero cuando no hay capacidad', () => {
    const ocupacion = calcularOcupacion([
      { ocupado_m3: 5, capacidad_m3: 0, ocupado_kg: 10, capacidad_kg: 0 },
    ]);

    expect(ocupacion.volumenPct).toBe(0);
    expect(ocupacion.pesoPct).toBe(0);
  });

  it('devuelve ceros si la respuesta no es una lista', () => {
    expect(calcularOcupacion(null)).toEqual({
      ocupadoM3: 0,
      capacidadM3: 0,
      libreM3: 0,
      ocupadoKg: 0,
      capacidadKg: 0,
      libreKg: 0,
      volumenPct: 0,
      pesoPct: 0,
    });
    expect(calcularOcupacion({})).toEqual(calcularOcupacion([]));
  });
});
