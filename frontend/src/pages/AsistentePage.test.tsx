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
  ultimoRol: 'usuario',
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
  ultimoRol: 'asistente',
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
  api.archivarConversacion.mockResolvedValue(undefined);
});

describe('AsistentePage', () => {
  it('abre en el hilo más reciente y muestra el historial sin duplicar acciones', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.')).toBeInTheDocument();
    expect(screen.getByText('Sin contexto de candidato')).toBeInTheDocument();
    expect(screen.queryByText('Contexto de Salmi')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Filtrar conversaciones')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nueva Conversación' })).toBeInTheDocument();
    // Con mensajes en el hilo, los chips de sugerencias ya no repiten el contenido.
    expect(screen.queryByRole('button', { name: '¿Cómo creo una solicitud?' })).not.toBeInTheDocument();
  });

  it('filtra el historial y abre una conversación con contexto', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.selectOptions(screen.getByLabelText('Filtrar conversaciones'), 'contexto');
    await userEvent.click(screen.getByRole('button', { name: /^Lucas Prueba · Técnico de mantención/ }));

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByText('Contexto: Lucas Prueba · Técnico de mantención')).toBeInTheDocument();
    expect(screen.getByText('Contexto de Salmi')).toBeInTheDocument();
    expect(screen.getByText('cv-lucas.pdf')).toBeInTheDocument();
    expect(api.obtenerConversacion).toHaveBeenCalledWith('c1');
  });

  it('busca por título en el historial', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.type(screen.getByLabelText('Buscar conversaciones'), 'lucas');
    expect(screen.queryByRole('button', { name: /Conversación general/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Lucas Prueba · Técnico de mantención/ })).toBeInTheDocument();
  });

  it('envía un mensaje en la conversación general', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Qué documentos subo?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(await screen.findByText('Preguntas sugeridas.')).toBeInTheDocument();
    expect(api.enviarMensaje).toHaveBeenCalledWith('c2', '¿Qué documentos subo?');
  });

  it('abre una ficha desde la URL y reemplaza el contexto por el hilo activo', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente?solicitud=s1', patron: '/asistente' });

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByText('cv-lucas.pdf')).toBeInTheDocument();
    expect(screen.getByText('Contexto: Lucas Prueba · Técnico de mantención')).toBeInTheDocument();
  });

  it('no crea una conversación vacía al pulsar Nueva Conversación', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Nueva Conversación' }));
    expect(api.abrirConversacion).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '¿Cómo creo una solicitud?' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Estados del proceso?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(api.abrirConversacion).toHaveBeenCalledWith({ nueva: true });
    expect(api.enviarMensaje).toHaveBeenCalledWith('c2', '¿Estados del proceso?');
  });

  it('archiva una conversación desde la fila del historial', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Archivar Lucas Prueba · Técnico de mantención' }));
    expect(api.archivarConversacion).toHaveBeenCalledWith('c1');
  });
});
