import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { ErrorApi } from '../api/cliente';
import { AsistentePage } from './AsistentePage';
import { renderEn } from '../test/utils';
import type { Conversacion, ConversacionDetalle } from '../lib/tiposAsistente';

const api = vi.hoisted(() => ({
  conversaciones: vi.fn(),
  identidad: vi.fn(),
  abrirConversacion: vi.fn(),
  previsualizarConversacion: vi.fn(),
  obtenerConversacion: vi.fn(),
  enviarMensaje: vi.fn(),
  confirmarAccion: vi.fn(),
  cancelarAccion: vi.fn(),
  cambiarContexto: vi.fn(),
  renombrarConversacion: vi.fn(),
  eliminarConversacion: vi.fn(),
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
      tipo: 'texto',
      metadata: {},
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
      tipo: 'texto',
      metadata: {},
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
      tipo: 'texto',
      metadata: {},
      aviso: null,
      modelo: null,
      creadoEn: '2026-11-04T00:01:00Z',
    },
    mensajeAsistente: {
      id: 'm6',
      conversacionId: id,
      rol: 'asistente',
      texto: 'Preguntas sugeridas.',
      tipo: 'texto',
      metadata: {},
      aviso: null,
      modelo: 'test',
      creadoEn: '2026-11-04T00:02:00Z',
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  api.conversaciones.mockResolvedValue([general, conversacion]);
  api.identidad.mockResolvedValue({
    id: 'u1',
    nombre: 'Ana Morales',
    correo: 'analista@demo.cl',
    rol: 'analista',
    alcance: 'Reclutamiento',
    herramientas: ['buscar_persona', 'ver_ficha'],
  });
  api.obtenerConversacion.mockImplementation(async (id: string) => (id === 'c2' ? detalleGeneral : detalle));
  api.abrirConversacion.mockResolvedValue(detalleGeneral);
  api.previsualizarConversacion.mockResolvedValue({
    conversacion,
    mensajes: detalle.mensajes,
    contexto: detalle.contexto,
  });
  api.enviarMensaje.mockImplementation(async (id: string, texto: string) => respuesta(id, texto));
  api.renombrarConversacion.mockImplementation(async (_id: string, titulo: string) => ({
    ...conversacion,
    titulo,
  }));
  api.eliminarConversacion.mockResolvedValue(undefined);
});

function RutaVisible() {
  const ubicacion = useLocation();
  return (
    <>
      <span data-testid="url">{`${ubicacion.pathname}${ubicacion.search}`}</span>
      <AsistentePage />
    </>
  );
}

describe('AsistentePage', () => {
  it('abre en el hilo más reciente y muestra el historial sin duplicar acciones', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar contexto' })).toHaveTextContent('General');
    expect(screen.queryByText('Contexto de Salmi')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Filtrar conversaciones')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nuevo chat' })).toBeInTheDocument();
    // Con mensajes en el hilo, los chips de sugerencias ya no repiten el contenido.
    expect(screen.queryByRole('button', { name: '¿Cuántas postulaciones hay?' })).not.toBeInTheDocument();
  });

  it('conserva el borrador al salir y volver al asistente', async () => {
    const { unmount } = renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'borrador sin enviar');
    unmount();

    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    const entrada = await screen.findByLabelText('Mensaje para Salmi');
    await waitFor(() => expect(entrada).toHaveValue('borrador sin enviar'));
  });

  it('retoma un chat nuevo con su borrador y contexto', async () => {
    const { unmount } = renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo chat' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Chat general' }));
    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'borrador de chat nuevo');
    unmount();

    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByLabelText('Mensaje para Salmi')).toHaveValue('borrador de chat nuevo');
    expect(screen.getByRole('button', { name: 'Cambiar contexto' })).toHaveTextContent('General');
  });

  it('filtra el historial y abre una conversación con contexto', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.selectOptions(screen.getByLabelText('Filtrar conversaciones'), 'contexto');
    await userEvent.click(screen.getByRole('button', { name: /^Lucas Prueba · Técnico de mantención/ }));

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar contexto' })).toHaveTextContent('Lucas Prueba');
    expect(screen.queryByText('Contexto de Salmi')).not.toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: 'Cambiar contexto' })).toHaveTextContent('Lucas Prueba');
  });

  it('no crea una conversación vacía al elegir Chat general', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Nuevo chat' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Chat general' }));
    expect(api.abrirConversacion).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '¿Cuántas postulaciones hay?' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), '¿Estados del proceso?');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    expect(api.abrirConversacion).toHaveBeenCalledWith({ nueva: true });
    expect(api.enviarMensaje).toHaveBeenCalledWith('c2', '¿Estados del proceso?');
  });

  it('oculta la traza cuando la herramienta ya muestra su tarjeta', async () => {
    const conResultado: ConversacionDetalle = {
      ...detalle,
      mensajes: [{
        ...detalle.mensajes[0],
        metadata: {
          herramientas: [{ nombre: 'listar_postulaciones', estado: 'ok', resumen: 'Listar postulaciones' }],
          resultados: [{ nombre: 'listar_postulaciones', resultado: { total: 0, postulaciones: [] } }],
        },
      }],
    };
    api.obtenerConversacion.mockResolvedValue(conResultado);

    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    expect(await screen.findByText('Postulaciones')).toBeInTheDocument();
    expect(screen.queryByText('Herramientas usadas')).not.toBeInTheDocument();
  });

  it('elimina una conversación con confirmación desde el menú de la fila', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Lucas Prueba · Técnico de mantención' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar' }));
    expect(screen.getByRole('dialog', { name: 'Eliminar chat' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));

    expect(api.eliminarConversacion).toHaveBeenCalledWith('c1');
  });

  it('renombra una conversación desde el menú de la fila', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Lucas Prueba · Técnico de mantención' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Renombrar' }));
    const entrada = screen.getByLabelText('Nuevo título');
    await userEvent.clear(entrada);
    await userEvent.type(entrada, 'Ficha de Lucas');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(api.renombrarConversacion).toHaveBeenCalledWith('c1', 'Ficha de Lucas');
  });

  it('muestra una propuesta y la confirma con Permitir/Denegar', async () => {
    const accion = {
      id: 'a1',
      herramienta: 'mover_planner',
      resumen: 'Mover la solicitud a Entrevista Realizada',
      estado: 'propuesta' as const,
      argumentos: { solicitudId: 's1', etapa: 'Entrevista Realizada' },
      resultado: null,
      expiraEn: '2099-01-01T00:00:00Z',
    };
    const conPropuesta: ConversacionDetalle = {
      ...detalle,
      mensajes: [
        ...detalle.mensajes,
        {
          id: 'm-prop',
          conversacionId: 'c1',
          rol: 'asistente',
          texto: 'Voy a mover la solicitud. ¿Permites que lo haga?',
          tipo: 'propuesta',
          metadata: {
            propuesta: {
              accionId: 'a1',
              herramienta: 'mover_planner',
              resumen: 'Mover la solicitud a Entrevista Realizada',
              detalle: { solicitudId: 's1', etapa: 'Entrevista Realizada' },
              expiraEn: '2099-01-01T00:00:00Z',
            },
          },
          aviso: null,
          modelo: 'test',
          creadoEn: '2026-11-04T00:03:00Z',
        },
      ],
      acciones: [accion],
    };
    api.obtenerConversacion.mockResolvedValue(conPropuesta);
    api.confirmarAccion.mockResolvedValue({
      accion: { ...accion, estado: 'ejecutada' },
      resultado: { ok: true },
      mensajeAsistente: {
        id: 'm-res',
        conversacionId: 'c1',
        rol: 'asistente',
        texto: 'Listo. Acción ejecutada.',
        tipo: 'resultado',
        metadata: {},
        aviso: null,
        modelo: null,
        creadoEn: '2026-11-04T00:04:00Z',
      },
    });

    renderEn(<AsistentePage />, { ruta: '/asistente?c=c1', patron: '/asistente' });
    expect(await screen.findByText('Acción propuesta')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Permitir:/ }));

    expect(api.confirmarAccion).toHaveBeenCalledWith('c1', 'a1');
    expect(await screen.findByText('Listo. Acción ejecutada.')).toBeInTheDocument();
  });

  it.each(['evaluador', 'jefatura'] as const)('adapta acciones y copy para %s', async (rol) => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente', rol });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Nuevo chat' }));
    expect(screen.queryByRole('menuitem', { name: 'Nuevas postulaciones' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Buscar solicitud' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Chat general' }));
    const copy = rol === 'evaluador' ? /Pregunta por tus solicitudes/ : /Consulta el proceso/;
    expect(screen.getAllByText(copy).length).toBeGreaterThan(0);
  });

  it('muestra carga y bloquea el envío mientras cambia de hilo', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    let resolver!: (detalle: ConversacionDetalle) => void;
    api.obtenerConversacion.mockImplementationOnce(
      () => new Promise<ConversacionDetalle>((resolve) => { resolver = resolve; }),
    );

    await userEvent.click(screen.getByRole('button', { name: /^Lucas Prueba/ }));
    expect(await screen.findByText('Cargando conversación…')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mensaje para Salmi')).not.toBeInTheDocument();

    resolver(detalle);
    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
  });

  it('no ofrece nuevas postulaciones como chat separado', async () => {
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: 'Nuevo chat' }));
    expect(screen.queryByRole('menuitem', { name: 'Nuevas postulaciones' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Chat general' })).toBeInTheDocument();
  });

  it('muestra los hilos antiguos de postulaciones como generales', async () => {
    const legacy: Conversacion = {
      ...general,
      id: 'c3',
      titulo: 'Nuevas postulaciones',
      contextoTipo: 'postulaciones',
      contextoId: null,
      ultimoMensaje: null,
      ultimoRol: null,
    };
    api.conversaciones.mockResolvedValue([general, legacy, conversacion]);

    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.selectOptions(screen.getByLabelText('Filtrar conversaciones'), 'general');
    expect(screen.getAllByRole('button', { name: /Nuevas postulaciones/ }).length).toBeGreaterThan(0);
  });

  it('abre un enlace antiguo con c y limpia el ID de la URL', async () => {
    renderEn(<RutaVisible />, { ruta: '/asistente?c=c1', patron: '/asistente' });
    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent('/asistente'));
    expect(screen.getByTestId('url').textContent).toBe('/asistente');
    expect(sessionStorage.getItem('aquachile.asistente.activa.u-admin')).toBe('c1');
  });

  it('ignora una conversación guardada que ya no existe', async () => {
    sessionStorage.setItem('aquachile.asistente.activa.u-admin', 'borrada');
    api.obtenerConversacion.mockImplementation(async (id: string) => {
      if (id === 'borrada') throw new ErrorApi(404, 'Conversación no encontrado');
      return id === 'c2' ? detalleGeneral : detalle;
    });
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });

    expect(await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.')).toBeInTheDocument();
    expect(screen.queryByText('Conversación no encontrado')).not.toBeInTheDocument();
    expect(api.obtenerConversacion).toHaveBeenCalledWith('c2');
  });

  it('ofrece reintentar cuando el asistente no está disponible', async () => {
    api.enviarMensaje.mockRejectedValueOnce(new ErrorApi(503, 'Asistente no disponible'));
    renderEn(<AsistentePage />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.type(screen.getByLabelText('Mensaje para Salmi'), 'Hola');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(api.enviarMensaje).toHaveBeenCalledTimes(2));
  });

  it('cambia de hilo sin escribir el ID en la URL', async () => {
    renderEn(<RutaVisible />, { ruta: '/asistente', patron: '/asistente' });
    await screen.findByText('Puedes crear una solicitud desde /solicitudes/nueva.');

    await userEvent.click(screen.getByRole('button', { name: /^Lucas Prueba/ }));

    expect(await screen.findByText('El CV muestra 3 años en mantenimiento.')).toBeInTheDocument();
    expect(screen.getByTestId('url').textContent).toBe('/asistente');
  });
});
