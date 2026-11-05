import { describe, expect, it } from 'vitest';
import { aExpediente, mesDe } from './expedientes';
import type { Solicitud } from './types';

const base: Solicitud = {
  id: '00000000-0000-0000-0000-000000000001',
  candidatoId: '00000000-0000-0000-0000-000000000002',
  candidatoNombre: 'Ana Pérez',
  cargo: 'Analista',
  familia: 'Administrativo',
  fechaSolicitud: '2026-03-10',
  estado: 'Pendiente',
  etapaPlanner: 'Evaluación Recibida',
  fechaEntrevista: null,
  categoria: null,
  responsableId: null,
  responsableNombre: null,
  observaciones: 'Notas de la solicitud',
  creadoEn: '2026-03-10T12:00:00.000Z',
  actualizadoEn: '2026-03-10T12:00:00.000Z',
};

describe('mesDe', () => {
  it('convierte la fecha ISO al mes en español', () => {
    expect(mesDe('2026-03-10')).toBe('marzo 2026');
  });

  it('no rompe con una fecha inválida', () => {
