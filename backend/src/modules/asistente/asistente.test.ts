import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { HttpError } from '../../errores.js';
import { CANDIDATO, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';
import { SOLICITUD_DEMO_LUCAS } from './cvDemo.js';

function crearCliente(respuesta = 'El perfil muestra experiencia en mantenimiento.'): {
  cliente: ClienteAsistente;
  llamadas: ChatAsistenteRequest[];
} {
  const llamadas: ChatAsistenteRequest[] = [];
  const cliente: ClienteAsistente = {
    chat: vi.fn(async (payload) => {
      llamadas.push(payload);
      return { respuesta, modelo: 'test:modelo' };
    }),
  };
  return { cliente, llamadas };
}

function reposConLucas() {
  return reposEnMemoria([
    solicitud({
      id: SOLICITUD_DEMO_LUCAS,
      candidatoNombre: 'Lucas Prueba',
      cargo: 'Técnico de mantención',
      familia: 'Técnico B C',
      estado: 'En proceso',
      responsableNombre: 'Elena Evaluadora',
      observaciones: 'Entrevista agendada.',
    }),
  ]);
}

describe('asistente interno', () => {
  it('resuelve la solicitud y envía el perfil al pod', async () => {
    const { cliente, llamadas } = crearCliente();
    const app = crearApp(reposConLucas(), { asistente: cliente });

    const r = await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: '¿Qué experiencia tiene?', solicitudId: SOLICITUD_DEMO_LUCAS });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('mantenimiento');
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]).toMatchObject({
      modo: 'interno',
      mensaje: '¿Qué experiencia tiene?',
      perfil: {
        candidatoNombre: 'Lucas Prueba',
        cargo: 'Técnico de mantención',
        familiaCargo: 'Técnico B C',
        estado: 'En proceso',
        responsable: 'Elena Evaluadora',
      },
    });
    expect(llamadas[0].perfil?.cvTexto).toContain('3 años de experiencia');
  });

  it('usa la última solicitud del candidato cuando se abre su ficha', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([
      solicitud({
        id: SOLICITUD_DEMO_LUCAS,
        candidatoId: CANDIDATO.id,
        candidatoNombre: 'Lucas Prueba',
        cargo: 'Técnico de mantención',
        familia: 'Técnico B C',
        estado: 'En proceso',
        responsableNombre: 'Elena Evaluadora',
        observaciones: 'Entrevista agendada.',
      }),
    ]);
    const app = crearApp(repos, { asistente: cliente });

    const r = await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: 'Resume la experiencia', candidatoId: CANDIDATO.id });

    expect(r.status).toBe(200);
    expect(llamadas[0].perfil).toMatchObject({
      candidatoNombre: 'Lucas Prueba',
      cargo: 'Técnico de mantención',
      estado: 'En proceso',
    });
    expect(llamadas[0].perfil?.cvTexto).toContain('mantenimiento');
  });

  it('responde con los datos del candidato si aún no tiene solicitud', async () => {
    const { cliente, llamadas } = crearCliente();
    const app = crearApp(reposEnMemoria(), { asistente: cliente });

    const r = await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: '¿Qué cargo tiene?', candidatoId: CANDIDATO.id });

    expect(r.status).toBe(200);
    expect(llamadas[0].perfil).toMatchObject({
      candidatoNombre: CANDIDATO.nombre,
      cargo: CANDIDATO.cargo,
      familiaCargo: CANDIDATO.familia,
      estado: null,
      cvTexto: null,
    });
  });

  it('enmascara nombres del candidato y responsable en el mensaje', async () => {
    const { cliente, llamadas } = crearCliente();
    const app = crearApp(reposConLucas(), { asistente: cliente });

    await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({
        mensaje: '¿Qué experiencia tiene Lucas Prueba y qué dijo Elena?',
        historial: [{ rol: 'usuario', texto: 'Elena Evaluadora agendó la entrevista.' }],
        solicitudId: SOLICITUD_DEMO_LUCAS,
      });

    expect(llamadas[0].mensaje).toContain('[CANDIDATO]');
    expect(llamadas[0].mensaje).toContain('[RESPONSABLE]');
    expect(llamadas[0].mensaje).not.toContain('Lucas');
    expect(llamadas[0].mensaje).not.toContain('Elena');
    expect(llamadas[0].historial[0].texto).not.toContain('Elena');
  });

  it('enmascara nombres de pila de tres letras', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([
      solicitud({
        id: SOLICITUD_DEMO_LUCAS,
        candidatoNombre: 'Ana Pérez',
        responsableNombre: 'Ivo Rojas',
      }),
    ]);
    const app = crearApp(repos, { asistente: cliente });

    await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: 'Ana lideró el turno y Ivo revisó.', solicitudId: SOLICITUD_DEMO_LUCAS });

    expect(llamadas[0].mensaje).not.toContain('Ana');
    expect(llamadas[0].mensaje).not.toContain('Ivo');
    expect(llamadas[0].mensaje).toContain('[CANDIDATO]');
    expect(llamadas[0].mensaje).toContain('[RESPONSABLE]');
  });

  it('exige sesión', async () => {
    const app = crearApp(reposConLucas(), { asistente: crearCliente().cliente });
    const r = await request(app).post('/api/asistente/chat').send({ mensaje: 'hola' });
    expect(r.status).toBe(401);
  });

  it('devuelve 404 si la solicitud no existe', async () => {
    const app = crearApp(reposConLucas(), { asistente: crearCliente().cliente });
    const r = await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: 'hola', solicitudId: '20000000-0000-4000-8000-000000000099' });
    expect(r.status).toBe(404);
  });

  it('no acepta contexto crudo desde el navegador', async () => {
    const app = crearApp(reposConLucas(), { asistente: crearCliente().cliente });
    const r = await request(app)
      .post('/api/asistente/chat')
      .set(como())
      .send({
        mensaje: 'hola',
        contextoPantalla: { cvTexto: 'inyectado' },
      });
    expect(r.status).toBe(400);
  });

  it('propaga el error del pod como 503', async () => {
    const cliente: ClienteAsistente = {
      chat: async () => {
        throw new HttpError(503, 'Asistente no disponible');
      },
    };
    const app = crearApp(reposConLucas(), { asistente: cliente });
    const r = await request(app).post('/api/asistente/chat').set(como()).send({ mensaje: 'hola' });
    expect(r.status).toBe(503);
  });
});

describe('asistente público', () => {
  it('responde sin sesión y no envía perfil', async () => {
    const { cliente, llamadas } = crearCliente('Puedes postular en /postular.');
    const app = crearApp(reposEnMemoria(), { asistente: cliente });

    const r = await request(app).post('/api/asistente/publico/chat').send({ mensaje: '¿Cómo postulo?' });

    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('/postular');
    expect(llamadas[0]).toMatchObject({ modo: 'publico', mensaje: '¿Cómo postulo?' });
    expect(llamadas[0].perfil).toBeUndefined();
  });

  it('rechaza solicitudId en modo público', async () => {
    const app = crearApp(reposEnMemoria(), { asistente: crearCliente().cliente });
    const r = await request(app)
      .post('/api/asistente/publico/chat')
      .send({ mensaje: 'hola', solicitudId: SOLICITUD_DEMO_LUCAS });
    expect(r.status).toBe(400);
  });

  it('valida el mensaje vacío', async () => {
    const app = crearApp(reposEnMemoria(), { asistente: crearCliente().cliente });
    const r = await request(app).post('/api/asistente/publico/chat').send({ mensaje: '   ' });
    expect(r.status).toBe(400);
  });
});
