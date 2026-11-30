import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CANDIDATO, renderEn, solicitud } from '../test/utils';
import { ExpedientePage } from './ExpedientePage';

const api = vi.hoisted(() => ({ obtener: vi.fn() }));
vi.mock('../api/expediente', () => ({ apiExpediente: api }));

const EXPEDIENTE = {
  candidato: CANDIDATO,
  proximaAccion: 'Entrevista agendada',
  solicitudes: [solicitud({ cargo: 'Operador de planta', estado: 'En proceso', responsableNombre: 'Elena Rojas', fechaEntrevista: '2026-12-01' })],
  postulaciones: [{
    id: 'p1', nombre: 'Pedro Ficticio', correo: 'p@test.cl', telefono: '+56 9 1', cargo: 'Operador',
    familia: 'Operativo', requisicionId: null, requisicionTitulo: 'Operador - Calbuco', fuente: 'portal',
    campana: '', respuestasFiltro: {}, filtroEstado: 'cumple', consentimientoVersion: 'v1', motivoRechazo: null,
    mensaje: '', cvUrl: null, cvNombre: null, estado: 'Aceptada', creadoEn: '2026-10-20T00:00:00Z',
    actualizadoEn: '2026-10-20T00:00:00Z',
  }],
  evaluaciones: [],
  documentos: [{
    id: 'd1', solicitudId: 's1', tipo: 'cv', nombreOriginal: 'CV.pdf', mime: 'application/pdf',
    bytes: 100, url: 'https://sp.demo/cv.pdf', proveedor: 'sharepoint', itemId: 'i1', creadoEn: '2026-11-01T00:00:00Z',
  }],
  mensajes: [{
    id: 'm1', candidatoId: 'c1', solicitudId: 's1', postulacionId: null, destinatario: 'p@test.cl',
    plantilla: 'entrevista_agendada', asunto: 'Entrevista agendada', cuerpo: '', estado: 'enviado',
    intentos: 1, proximoIntento: '2026-11-01T00:00:00Z', ultimoError: null, metadata: {},
    creadoEn: '2026-11-01T00:00:00Z', enviadoEn: '2026-11-01T00:00:00Z',
  }],
  timeline: [{
    id: 'e1', actorId: null, actorNombre: 'Ana', actorRol: 'analista', entidad: 'solicitud',
    entidadId: 's1', accion: 'solicitud_creada', datos: {}, creadoEn: '2026-11-01T00:00:00Z',
  }],
};

describe('ExpedientePage', () => {
  it('muestra procesos, postulaciones, documentos, timeline y mensajes', async () => {
    api.obtener.mockResolvedValue(EXPEDIENTE);
    renderEn(<ExpedientePage />, { ruta: '/candidatos/c1', patron: '/candidatos/:id' });

    expect(await screen.findByRole('heading', { name: CANDIDATO.nombre })).toBeInTheDocument();
    expect(screen.getAllByText('Entrevista agendada').length).toBeGreaterThan(0);
    expect(screen.getByText('Operador - Calbuco')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', 'https://sp.demo/cv.pdf');
    expect(screen.getByText('solicitud_creada')).toBeInTheDocument();
    expect(screen.getByText('1 procesos · 1 documentos')).toBeInTheDocument();
  });

  it('muestra los vacíos cuando no hay datos', async () => {
    api.obtener.mockResolvedValue({ ...EXPEDIENTE, solicitudes: [], postulaciones: [], documentos: [], mensajes: [], timeline: [] });
    renderEn(<ExpedientePage />, { ruta: '/candidatos/c1', patron: '/candidatos/:id' });
    expect(await screen.findByText('Sin procesos.')).toBeInTheDocument();
    expect(screen.getByText('Sin postulaciones.')).toBeInTheDocument();
    expect(screen.getByText('Sin documentos.')).toBeInTheDocument();
    expect(screen.getByText('Sin mensajes.')).toBeInTheDocument();
  });

  it('permite reintentar cuando falla', async () => {
    api.obtener.mockRejectedValueOnce(new Error('No se pudo conectar'));
    renderEn(<ExpedientePage />, { ruta: '/candidatos/c1', patron: '/candidatos/:id' });
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
