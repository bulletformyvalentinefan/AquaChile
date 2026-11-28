import { describe, expect, it } from 'vitest';
import { FAMILIAS_CARGO } from '../../catalogos.js';
import { PREGUNTAS_POR_FAMILIA } from './familias-preguntas.js';

describe('preguntas por familia', () => {
  it('cubre todas las familias con al menos 5 preguntas', () => {
    for (const familia of FAMILIAS_CARGO) {
      expect(PREGUNTAS_POR_FAMILIA[familia], familia).toBeDefined();
      expect(PREGUNTAS_POR_FAMILIA[familia].length, familia).toBeGreaterThanOrEqual(5);
      expect(PREGUNTAS_POR_FAMILIA[familia].every((p) => p.trim().length > 10), familia).toBe(true);
    }
  });

  it('no deja preguntas duplicadas dentro de una familia', () => {
    for (const familia of FAMILIAS_CARGO) {
      expect(new Set(PREGUNTAS_POR_FAMILIA[familia]).size, familia).toBe(PREGUNTAS_POR_FAMILIA[familia].length);
    }
  });
});
