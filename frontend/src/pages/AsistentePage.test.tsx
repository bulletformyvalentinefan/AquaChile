import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsistentePage } from './AsistentePage';
import { renderEn } from '../test/utils';
import type { Conversacion, ConversacionDetalle } from '../lib/tiposAsistente';

const api = vi.hoisted(() => ({
  conversaciones: vi.fn(),
  abrirConversacion: vi.fn(),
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

beforeEach(() => {
  vi.clearAllMocks();
  api.conversaciones.mockResolvedValue([conversacion]);
  api.obtenerConversacion.mockResolvedValue(detalle);
  api.abrirConversacion.mockResolvedValue(detalle);
  api.enviarMensaje.mockResolvedValue({
    respuesta: 'Preguntas sugeridas.',
    modelo: 'test',
    mensajeUsuario: {
      id: 'm2',
      conversacionId: 'c1',
      rol: 'usuario',
      texto: 'Prepara preguntas',
      aviso: null,
      modelo: null,
      creadoEn: '2026-11-04T00:01:00Z',
    },
    mensajeAsistente: {
      id: 'm3',
      conversacionId: 'c1',
      rol: 'asistente',
      texto: 'Preguntas sugeridas.',
      aviso: null,
      modelo: 'test',
      creadoEn: '2026-11-04T00:02:00Z',
    },
  });
});

describe('AsistentePage', () => {
  it('retoma el hilo más reciente y muestra el contexto y sus archivos', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByText('Contexto: Lucas Prueba · Técnico de mantención')).toBeInTheDocument();
    expect(screen.getByText('cv-lucas.pdf')).toBeInTheDocument();
  });

  it('envía un mensaje y muestra la respuesta guardada', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('El CV muestra 3 años en mantenimiento.');

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'Prepara preguntas');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByText('Preguntas sugeridas.')).toBeInTheDocument();
    expect(api.enviarMensaje).toHaveBeenCalledWith('c1', 'Prepara preguntas');
  });
});
