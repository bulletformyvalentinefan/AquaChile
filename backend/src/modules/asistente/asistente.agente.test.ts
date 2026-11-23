import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, crearRepoAccionesFake, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';

const SOLICITUD = '20000000-0000-4000-8000-000000000001';

function clienteCon(respuestas: string[]) {
  const llamadas: ChatAsistenteRequest[] = [];
  let i = 0;
  const cliente: ClienteAsistente = {
    chat: vi.fn(async (payload) => {
      llamadas.push(payload);
      const respuesta = respuestas[Math.min(i, respuestas.length - 1)];
      i += 1;
      return { respuesta, modelo: 'test:agente' };
    }),
  };
  return { cliente, llamadas };
}

function appCon(respuestas: string[]) {
  const repos = reposEnMemoria([
    solicitud({
      id: SOLICITUD,
      estado: 'Pendiente',
      responsableId: EVALUADORA.id,
      responsableNombre: EVALUADORA.nombre,
    }),
  ]);
  repos.acciones = crearRepoAccionesFake();
  const { cliente, llamadas } = clienteCon(respuestas);
  return { app: crearApp(repos, { asistente: cliente }), llamadas, repos };
}

async function crearConversacion(app: ReturnType<typeof crearApp>) {
  const r = await request(app)
    .post('/api/asistente/conversaciones')
    .set(como(ANALISTA))
    .send({ tipo: 'postulaciones' });
  expect(r.status).toBe(200);
  return r.body.conversacion.id as string;
}

describe('agente del asistente', () => {
  it('ejecuta una herramienta de lectura y responde con su resultado', async () => {
    const { app, llamadas } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({ tipo: 'respuesta', texto: 'No hay postulaciones pendientes.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ANALISTA))
      .send({ mensaje: '¿Cuántas postulaciones hay?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('No hay postulaciones');
    expect(r.body.herramientas[0]).toMatchObject({ nombre: 'listar_postulaciones', estado: 'ok' });
    expect(llamadas[0].modo).toBe('agente');
    expect(llamadas[1].modo).toBe('agente');
    expect(JSON.stringify(llamadas[1].historial)).toContain('listar_postulaciones');
  });

  it('propone una escritura y solo la ejecuta al confirmar', async () => {
    const { app, repos } = appCon([
      JSON.stringify({
        tipo: 'herramienta',
        nombre: 'cambiar_estado',
        argumentos: { solicitudId: SOLICITUD, estado: 'En proceso' },
      }),
    ]);
    const id = await crearConversacion(app);

    const propuesta = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ANALISTA))
      .send({ mensaje: 'Pon la solicitud en proceso' });

    expect(propuesta.status).toBe(200);
    expect(propuesta.body.propuesta).toMatchObject({ herramienta: 'cambiar_estado' });
    expect(repos.datos[0].estado).toBe('Pendiente');

    const confirmada = await request(app)
      .post(`/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/confirmar`)
      .set(como(ANALISTA));

    expect(confirmada.status).toBe(200);
    expect(confirmada.body.resultado.solicitud.estado).toBe('En proceso');
    expect(repos.datos[0].estado).toBe('En proceso');
    expect(repos.eventos.some((e) => e.accion === 'ejecutada' && e.entidad === 'asistente_accion')).toBe(true);
  });

  it('cancela una propuesta sin ejecutar la escritura', async () => {
    const { app, repos } = appCon([
      JSON.stringify({
        tipo: 'herramienta',
        nombre: 'cambiar_estado',
        argumentos: { solicitudId: SOLICITUD, estado: 'En proceso' },
      }),
    ]);
    const id = await crearConversacion(app);

    const propuesta = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ANALISTA))
      .send({ mensaje: 'Pon la solicitud en proceso' });

    const cancelada = await request(app)
      .post(`/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/cancelar`)
      .set(como(ANALISTA));

    expect(cancelada.status).toBe(200);
    expect(repos.datos[0].estado).toBe('Pendiente');
  });
});
