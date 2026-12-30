import { describe, expect, it } from 'vitest';
import { formatVolume, formatWeight } from './format';

describe('formatVolume', () => {
  it('devuelve guion para valores vacios o invalidos', () => {
    expect(formatVolume(null)).toBe('—');
    expect(formatVolume(undefined)).toBe('—');
    expect(formatVolume('')).toBe('—');
    expect(formatVolume('abc')).toBe('—');
  });

  it('formatea cero y decimales con la configuracion regional', () => {
    expect(formatVolume(0)).toBe('0');
    expect(formatVolume(1.5)).toBe('1,5');
    expect(formatVolume(12.3456)).toBe('12,346');
  });

  it('muestra el indicador especial para valores muy pequenos', () => {
    expect(formatVolume(0.0005)).toBe('< 0,001');
  });
});

describe('formatWeight', () => {
  it('devuelve guion para valores vacios o invalidos', () => {
    expect(formatWeight(null)).toBe('—');
    expect(formatWeight(undefined)).toBe('—');
    expect(formatWeight('')).toBe('—');
  });

  it('formatea siempre con dos decimales', () => {
    expect(formatWeight(0)).toBe('0,00');
    expect(formatWeight(12.3)).toBe('12,30');
    expect(formatWeight(12.346)).toBe('12,35');
  });
});
