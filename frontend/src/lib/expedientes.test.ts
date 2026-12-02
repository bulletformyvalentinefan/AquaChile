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
  horaEntrevista: null,
  reunionInicioEn: null,
  reunionFinEn: null,
  confirmacion: 'pendiente',
  teamsMeetingId: null,
  joinWebUrl: null,
  calendarioTipo: null,
  calendarEventUrl: null,
  googleEventId: null,
  organizadorGoogleEventUrl: null,
  organizadorGoogleEventId: null,
  transcriptStatus: 'pendiente',
  transcriptUrl: null,
  categoria: null,
  responsableId: null,
  responsableNombre: null,
  observaciones: 'Notas de la solicitud',
  sharepointFolderId: null,
  sharepointFolderUrl: null,
  sharepointFolderPath: null,
  plannerTaskId: null,
  informeIaEstado: 'pendiente',
  resultadoProceso: null,
  motivoCierre: null,
  cerradaEn: null,
  cerradaPor: null,
  etapaDesde: '2026-03-10T12:00:00.000Z',
  syncEstado: 'PENDIENTE_SYNC',
  lastSyncAt: null,
  creadoEn: '2026-03-10T12:00:00.000Z',
  actualizadoEn: '2026-03-10T12:00:00.000Z',
};

describe('mesDe', () => {
  it('convierte la fecha ISO al mes en español', () => {
    expect(mesDe('2026-03-10')).toBe('Marzo 2026');
  });

  it('no rompe con una fecha inválida', () => {
    expect(mesDe('')).toBe('Sin fecha');
  });
});

describe('aExpediente', () => {
  it('usa la etapa, la fecha y la categoría que vienen de Supabase', () => {
    const e = aExpediente({
      ...base,
      etapaPlanner: 'Entrevista Realizada',
      fechaEntrevista: '2026-03-17',
      categoria: 'Recomendado',
    });
    expect(e.nombre).toBe('Ana Pérez');
    expect(e.responsable).toBe('Sin asignar');
    expect(e.mes).toBe('Marzo 2026');
    expect(e.columna).toBe('Entrevista Realizada');
    expect(e.fechaEntrevista).toBe('2026-03-17');
    expect(e.categoria).toBe('Recomendado');
    expect(e.notas).toBe('Notas de la solicitud');
  });

  it('deja vacíos los campos que aún no existen en la base', () => {
    const e = aExpediente(base);
    expect(e.columna).toBe('Evaluación Recibida');
    expect(e.fechaEntrevista).toBe('');
    expect(e.categoria).toBe('');
  });
});
