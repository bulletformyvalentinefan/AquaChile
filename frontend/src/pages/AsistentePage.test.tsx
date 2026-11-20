import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsistentePage } from './AsistentePage';
import { renderEn } from '../test/utils';
import type { Conversacion, ConversacionDetalle } from '../lib/tiposAsistente';

const api = vi.hoisted(() => ({
  conversaciones: vi.fn(),
  abrirConversacion: vi.fn(),
  previsualizarConversacion: vi.fn(),
  obtenerConversacion: vi.fn(),
  enviarMensaje: vi.fn(),
  archivarConversacion: vi.fn(),
  interno: vi.fn(),
  publico: vi.fn(),
}));
vi.mock('../api/asistente', () => ({ apiAsistente: api }));

const conversacion: Conversacion = {
  id: 'c1',
  titulo: 'Lucas Prueba · Técnico de mantención',
  contextoTipo: 'solicitud',
  contextoId: 's1',
  creadoEn: '2026-11-04T00:00:00Z',
  actualizadoEn: '2026-11-04T00:00:00Z',
  archivadaEn: null,
  ultimoMensaje: '¿Qué experiencia tiene?',
};

const general: Conversacion = {
  id: 'c2',
  titulo: 'Conversación general',
  contextoTipo: 'general',
  contextoId: null,
  creadoEn: '2026-11-04T00:00:00Z',
  actualizadoEn: '2026-11-04T00:00:00Z',
  archivadaEn: null,
  ultimoMensaje: '¿Cómo creo una solicitud?',
};

const detalle: ConversacionDetalle = {
  conversacion,
  mensajes: [
    {
      id: 'm1',
      conversacionId: 'c1',
      rol: 'asistente',
      texto: 'El CV muestra 3 años en mantenimiento.',
      aviso: null,
      modelo: 'test',
      creadoEn: '2026-11-04T00:00:00Z',
    },
  ],
  contexto: {
    tipo: 'solicitud',
    id: 's1',
    etiqueta: 'Lucas Prueba · Técnico de mantención',
    detalles: [{ etiqueta: 'Cargo', valor: 'Técnico de mantención' }],
    archivos: ['cv-lucas.pdf'],
  },
};

const detalleGeneral: ConversacionDetalle = {
  conversacion: general,
  mensajes: [
    {
      id: 'm4',
      conversacionId: 'c2',
      rol: 'asistente',
      texto: 'Puedes crear una solicitud desde /solicitudes/nueva.',
      aviso: null,
      modelo: 'test',
      creadoEn: '2026-11-04T00:00:00Z',
    },
  ],
  contexto: { tipo: 'general', id: null, etiqueta: 'Sin candidato', detalles: [], archivos: [] },
};

function respuesta(id: string, texto: string) {
  return {
    respuesta: texto,
    modelo: 'test',
    mensajeUsuario: {
      id: 'm5',
      conversacionId: id,
      rol: 'usuario',
      texto,
      aviso: null,
      modelo: null,
      creadoEn: '2026-11-04T00:01:00Z',
    },
    mensajeAsistente: {
      id: 'm6',
      conversacionId: id,
      rol: 'asistente',
      texto: 'Preguntas sugeridas.',
      aviso: null,
      modelo: 'test',
      creadoEn: '2026-11-04T00:02:00Z',
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  api.conversaciones.mockResolvedValue([general, conversacion]);
  api.obtenerConversacion.mockImplementation(async (id: string) => (id === 'c2' ? detalleGeneral : detalle));
  api.abrirConversacion.mockResolvedValue(detalleGeneral);
  api.previsualizarConversacion.mockResolvedValue({
    conversacion,
    mensajes: detalle.mensajes,
    contexto: detalle.contexto,
  });
  api.enviarMensaje.mockImplementation(async (id: string, texto: string) => respuesta(id, texto));
});

describe('AsistentePage', () => {
  it('abre en modo general, sin contexto de candidato', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.')).toBeInTheDocument();
    expect(screen.getByText('Sin contexto de candidato')).toBeInTheDocument();
    expect(screen.queryByText('Contexto de Salmi')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '¿Cómo creo una solicitud?' })).toBeInTheDocument();
  });

  it('cambia al modo con contexto y muestra la carpeta y sus archivos', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('tab', { name: 'Con contexto' }));

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByText('Contexto: Lucas Prueba · Técnico de mantención')).toBeInTheDocument();
    expect(screen.getByText('Contexto de Salmi')).toBeInTheDocument();
    expect(screen.getByText('cv-lucas.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resume la experiencia' })).toBeInTheDocument();
  });

  it('envía un mensaje en la conversación general', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Qué documentos subo?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByText('Preguntas sugeridas.')).toBeInTheDocument();
    expect(api.enviarMensaje).toHaveBeenCalledWith('c2', '¿Qué documentos subo?');
  });

  it('abre una ficha en modo con contexto desde la URL', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente?solicitud=s1', patron: '/asistente' });

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByText('cv-lucas.pdf')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Con contexto' })).toHaveAttribute('aria-selected', 'true');
  });
});
