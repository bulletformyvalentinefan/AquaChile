import { describe, expect, it } from 'vitest';
import { toneEstado } from './ui';

describe('toneEstado', () => {
  it('asigna un tono semántico por estado sin distinguir mayúsculas', () => {
    expect(toneEstado('Pendiente')).toBe('pendiente');
    expect(toneEstado('EN PROCESO')).toBe('proceso');
    expect(toneEstado('Finalizada')).toBe('exito');
    expect(toneEstado('rechazada')).toBe('rechazo');
    expect(toneEstado('borrador')).toBe('neutral');
  });
});
