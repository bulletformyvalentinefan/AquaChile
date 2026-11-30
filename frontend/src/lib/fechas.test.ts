import { describe, expect, it } from 'vitest';
import { fechaCorta, horaCorta } from './fechas';

describe('fechas', () => {
  it('formatea una fecha ISO y deja intacto un valor inválido', () => {
    expect(fechaCorta('2026-11-30')).toContain('2026');
    expect(fechaCorta('no-es-fecha')).toBe('no-es-fecha');
  });

  it('formatea la hora y devuelve vacío si el ISO es inválido', () => {
    expect(horaCorta('2026-11-30T14:30:00Z')).toMatch(/\d{2}:\d{2}/);
    expect(horaCorta('no-es-fecha')).toBe('');
  });
});
