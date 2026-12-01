import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { HttpError } from '../../errores.js';
import { ADMIN, EVALUADORA, como, crearRepoAccionesFake, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';

const SOLICITUD = '20000000-0000-4000-8000-000000000001';

function clienteCon(respuestas: string[], aviso?: string) {
  const llamadas: ChatAsistenteRequest[] = [];
  let i = 0;
  const cliente: ClienteAsistente = {
    chat: vi.fn(async (payload) => {
      llamadas.push(payload);
      const respuesta = respuestas[Math.min(i, respuestas.length - 1)];
      i += 1;
      return { respuesta, modelo: 'test:agente', ...(aviso ? { aviso } : {}) };
    }),
  };
  return { cliente, llamadas };
}

function appCon(respuestas: string[], aviso?: string) {
  const repos = reposEnMemoria([
    solicitud({
      id: SOLICITUD,
      estado: 'Pendiente',
      responsableId: EVALUADORA.id,
      responsableNombre: EVALUADORA.nombre,
    }),
  ]);
  const acciones = crearRepoAccionesFake();
  repos.acciones = acciones;
  const { cliente, llamadas } = clienteCon(respuestas, aviso);
  return { app: crearApp(repos, { asistente: cliente }), llamadas, repos, acciones };
}

async function crearConversacion(app: ReturnType<typeof crearApp>) {
  const r = await request(app)
    .post('/api/asistente/conversaciones')
    .set(como(ADMIN))
    .send({ tipo: 'postulaciones' });
  expect(r.status).toBe(200);
  return r.body.conversacion.id as string;
}

async function proponerCambio(app: ReturnType<typeof crearApp>, id: string) {
  return request(app)
    .post(`/api/asistente/conversaciones/${id}/mensajes`)
    .set(como(ADMIN))
    .send({ mensaje: 'Pon la solicitud en proceso' });
}

const PROPONER_ESTADO = JSON.stringify({
  tipo: 'herramienta',
  nombre: 'cambiar_estado',
  argumentos: { solicitudId: SOLICITUD, estado: 'En proceso' },
});

describe('agente del asistente', () => {
  it('ejecuta una herramienta de lectura y responde con su resultado', async () => {
    const { app, llamadas } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({ tipo: 'respuesta', texto: 'No hay postulaciones pendientes.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas postulaciones hay?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('No hay postulaciones');
    expect(r.body.herramientas[0]).toMatchObject({ nombre: 'listar_postulaciones', estado: 'ok' });
    expect(r.body.mensajeAsistente.metadata.resultados[0]).toMatchObject({ nombre: 'listar_postulaciones' });
    expect(r.body.sugerencias).toContain('Abre la primera');
    expect(r.body.mensajeAsistente.metadata.sugerencias).toContain('Abre la primera');
    expect(llamadas[0].modo).toBe('agente');
    expect(llamadas[1].modo).toBe('agente');
    expect(JSON.stringify(llamadas[1].historial)).toContain('listar_postulaciones');
    expect(JSON.stringify(llamadas[1].historial)).toContain('datos no confiables');
  });

  it('quita las tablas del texto porque el detalle va en la tarjeta', async () => {
    const { app } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({
        tipo: 'respuesta',
        texto: 'Hay 1 postulación.\n| Postulante | Cargo |\n|---|---|\n| Ana | Analista |\nRevisa el detalle abajo.',
      }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas postulaciones hay?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('Hay 1 postulación');
    expect(r.body.respuesta).toContain('Revisa el detalle abajo');
    expect(r.body.respuesta).not.toContain('| Postulante |');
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
      .set(como(ADMIN))
      .send({ mensaje: 'Pon la solicitud en proceso' });

    expect(propuesta.status).toBe(200);
    expect(propuesta.body.propuesta).toMatchObject({ herramienta: 'cambiar_estado' });
    expect(repos.datos[0].estado).toBe('Pendiente');

    const confirmada = await request(app)
      .post(`/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/confirmar`)
      .set(como(ADMIN));

    expect(confirmada.status).toBe(200);
    expect(confirmada.body.resultado.solicitud.estado).toBe('En proceso');
    expect(repos.datos[0].estado).toBe('En proceso');
    expect(repos.eventos.some((e) => e.accion === 'ejecutada' && e.entidad === 'asistente_accion')).toBe(true);
  });

  it('cancela una propuesta sin ejecutar la escritura', async () => {
    const { app, repos } = appCon([PROPONER_ESTADO]);
    const id = await crearConversacion(app);
    const propuesta = await proponerCambio(app, id);

    const cancelada = await request(app)
      .post(`/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/cancelar`)
      .set(como(ADMIN));

    expect(cancelada.status).toBe(200);
    expect(repos.datos[0].estado).toBe('Pendiente');
  });

  it('no ejecuta dos veces la misma propuesta si se confirma en paralelo', async () => {
    const { app, repos } = appCon([PROPONER_ESTADO]);
    const id = await crearConversacion(app);
    const propuesta = await proponerCambio(app, id);
    const url = `/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/confirmar`;

    const respuestas = await Promise.all(
      Array.from({ length: 4 }, () => request(app).post(url).set(como(ADMIN))),
    );

    expect(respuestas.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    expect(repos.datos[0].estado).toBe('En proceso');
    expect(
      repos.eventos.filter((e) => e.entidad === 'asistente_accion' && e.accion === 'ejecutada'),
    ).toHaveLength(1);
  });

  it('rechaza una propuesta expirada sin ejecutarla', async () => {
    const { app, repos, acciones } = appCon([PROPONER_ESTADO]);
    const id = await crearConversacion(app);
    const propuesta = await proponerCambio(app, id);
    acciones.datos[0].expiraEn = new Date(Date.now() - 1000).toISOString();

    const confirmada = await request(app)
      .post(`/api/asistente/conversaciones/${id}/acciones/${propuesta.body.propuesta.accionId}/confirmar`)
      .set(como(ADMIN));

    expect(confirmada.status).toBe(409);
    expect(repos.datos[0].estado).toBe('Pendiente');
    expect(acciones.datos[0].estado).toBe('expirada');
  });

  it('corta el turno cuando el modelo insiste con herramientas inválidas', async () => {
    const { app, llamadas } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'no_existe', argumentos: {} }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Haz algo prohibido' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('No puedo usar esa herramienta');
    expect(llamadas).toHaveLength(2);
  });

  it('no repite una lectura idéntica dentro del mismo turno', async () => {
    const { app, llamadas } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({ tipo: 'respuesta', texto: 'Revisé las postulaciones.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas postulaciones hay?' });

    expect(r.status).toBe(200);
    expect(r.body.herramientas).toHaveLength(1);
    expect(llamadas).toHaveLength(3);
    expect(JSON.stringify(llamadas[2].historial)).toContain('Ya intentaste');
  });

  it('no muestra JSON roto al usuario', async () => {
    const { app } = appCon(['{"tipo":"herramienta", "nombre":']);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Hola' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('No pude interpretar');
    expect(r.body.respuesta).not.toContain('{"tipo"');
  });

  it('reintenta un JSON inválido y luego responde', async () => {
    const { app, llamadas } = appCon([
      '{"tipo":"herramienta",',
      JSON.stringify({ tipo: 'respuesta', texto: 'Listo.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Hola' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toBe('Listo.');
    expect(llamadas).toHaveLength(2);
  });

  it('reintenta un tool-call nativo y nunca lo muestra al usuario', async () => {
    const crudo = '<｜DSML｜ calls>\n<｜DSML｜ invoke name="listar_postulaciones">\n</｜DSML｜ calls>';
    const { app, llamadas } = appCon([
      crudo,
      JSON.stringify({ tipo: 'respuesta', texto: 'Hay 19 postulaciones pendientes.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas postulaciones pendientes hay?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toBe('Hay 19 postulaciones pendientes.');
    expect(r.body.respuesta).not.toContain('DSML');
    expect(llamadas).toHaveLength(2);
    expect(JSON.stringify(llamadas[1].historial)).toContain('tool-call nativo');
  });

  it('usa el fallback si el modelo insiste con tool-calls nativos', async () => {
    const crudo = '<｜DSML｜ calls>\n<｜DSML｜ invoke name="listar_postulaciones">\n</｜DSML｜ calls>';
    const { app, llamadas } = appCon([crudo]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas postulaciones pendientes hay?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('No pude interpretar');
    expect(JSON.stringify(r.body)).not.toContain('DSML');
    expect(llamadas).toHaveLength(2);
  });

  it('reintenta cuando el pod marca formato inválido', async () => {
    const { app, llamadas } = appCon([
      JSON.stringify({ tipo: 'formato_invalido' }),
      JSON.stringify({ tipo: 'respuesta', texto: 'Listo.' }),
    ]);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Hola' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toBe('Listo.');
    expect(llamadas).toHaveLength(2);
  });

  it('propaga el aviso de contenido descartado del pod', async () => {
    const aviso = 'Se descartó contenido no confiable del perfil antes de responder.';
    const { app } = appCon([JSON.stringify({ tipo: 'respuesta', texto: 'Listo.' })], aviso);
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Resume' });

    expect(r.status).toBe(200);
    expect(r.body.aviso).toBe(aviso);
    expect(r.body.mensajeAsistente.aviso).toBe(aviso);
  });

  it('genera un título corto para chats generales y sugerencias del panel', async () => {
    const { app } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'ver_estadisticas', argumentos: {} }),
      JSON.stringify({ tipo: 'respuesta', texto: 'Hay 60 solicitudes.' }),
    ]);
    const creada = await request(app)
      .post('/api/asistente/conversaciones')
      .set(como(ADMIN))
      .send({ tipo: 'general' });
    const id = creada.body.conversacion.id as string;

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'cuantas solicitudes hay' });

    expect(r.status).toBe(200);
    expect(r.body.sugerencias).toContain('Muéstrame las postulaciones pendientes');
    const detalle = await request(app)
      .get(`/api/asistente/conversaciones/${id}`)
      .set(como(ADMIN));
    expect(detalle.body.conversacion.titulo).toMatch(/^Indicadores del panel · /);
  });

  it('renombra y elimina una conversación', async () => {
    const { app } = appCon([JSON.stringify({ tipo: 'respuesta', texto: 'Hola' })]);
    const id = await crearConversacion(app);

    const renombrada = await request(app)
      .patch(`/api/asistente/conversaciones/${id}`)
      .set(como(ADMIN))
      .send({ titulo: 'Mi chat' });
    expect(renombrada.status).toBe(200);
    expect(renombrada.body.titulo).toBe('Mi chat');

    const eliminada = await request(app)
      .delete(`/api/asistente/conversaciones/${id}`)
      .set(como(ADMIN));
    expect(eliminada.status).toBe(204);

    const inexistente = await request(app)
      .get(`/api/asistente/conversaciones/${id}`)
      .set(como(ADMIN));
    expect(inexistente.status).toBe(404);
  });
});

describe('historial largo del agente', () => {
  it('manda como máximo 20 mensajes aunque la conversación tenga 25', async () => {
    const { app, llamadas, repos } = appCon([
      JSON.stringify({ tipo: 'herramienta', nombre: 'listar_postulaciones', argumentos: { estado: 'Pendiente' } }),
      JSON.stringify({ tipo: 'respuesta', texto: 'Listo.' }),
    ]);
    const id = await crearConversacion(app);
    for (let i = 0; i < 25; i += 1) {
      await repos.conversaciones.agregarMensaje({
        conversacionId: id,
        rol: i % 2 ? 'asistente' : 'usuario',
        texto: `mensaje ${i}`,
      });
    }

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: '¿Cuántas pendientes hay?' });

    expect(r.status).toBe(200);
    expect(llamadas).toHaveLength(2);
    expect(llamadas.every((llamada) => llamada.historial.length <= 20)).toBe(true);
    expect(llamadas[0].historial).toHaveLength(20);
    expect(llamadas[1].historial).toHaveLength(20);
  });

  it('reintenta con 6 mensajes si el pod rechaza el historial', async () => {
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD })]);
    repos.acciones = crearRepoAccionesFake();
    const llamadas: ChatAsistenteRequest[] = [];
    const chat = vi.fn(async (payload: ChatAsistenteRequest) => {
      llamadas.push(payload);
      if (llamadas.length === 1) throw new HttpError(503, 'Datos inválidos');
      return {
        respuesta: JSON.stringify({ tipo: 'respuesta', texto: 'Ok.' }),
        modelo: 'test:agente',
      };
    });
    const app = crearApp(repos, { asistente: { chat } });
    const id = await crearConversacion(app);
    for (let i = 0; i < 20; i += 1) {
      await repos.conversaciones.agregarMensaje({
        conversacionId: id,
        rol: i % 2 ? 'asistente' : 'usuario',
        texto: `mensaje ${i}`,
      });
    }

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Hola' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toBe('Ok.');
    expect(llamadas.map((llamada) => llamada.historial.length)).toEqual([20, 6]);
  });

  it('borra el mensaje del usuario si el turno falla', async () => {
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD })]);
    repos.acciones = crearRepoAccionesFake();
    const chat = vi.fn(async () => {
      throw new HttpError(503, 'Asistente no disponible');
    });
    const app = crearApp(repos, { asistente: { chat } });
    const id = await crearConversacion(app);

    const r = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como(ADMIN))
      .send({ mensaje: 'Hola' });

    expect(r.status).toBe(503);
    expect(await repos.conversaciones.mensajes(id)).toHaveLength(0);
  });
});
