import { describe, expect, it } from 'vitest';
import { LIMITE_MAX, paginacion } from './paginacion.js';

describe('paginación', () => {
  it('acepta límites dentro del rango', () => {
    expect(paginacion.limit.parse('50')).toBe(50);
    expect(paginacion.limit.parse(LIMITE_MAX)).toBe(LIMITE_MAX);
  });

  it('rechaza límites fuera del rango', () => {
    expect(paginacion.limit.safeParse('0').success).toBe(false);
    expect(paginacion.limit.safeParse(String(LIMITE_MAX + 1)).success).toBe(false);
  });
});
