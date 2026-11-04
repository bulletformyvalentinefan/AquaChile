import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { CANDIDATO, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';
import { SOLICITUD_DEMO_LUCAS } from './cvDemo.js';

function crearCliente(respuesta = 'El perfil muestra experiencia en mantenimiento.') {
  const llamadas: ChatAsistenteRequest[] = [];
  const cliente: ClienteAsistente = { chat: vi.fn(async (payload) => { llamadas.push(payload); return { respuesta, modelo: 'test:modelo' }; }) };
  return { cliente, llamadas };
}

const reposConLucas = () => reposEnMemoria([
  solicitud({ id: SOLICITUD_DEMO_LUCAS, candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención', familia: 'Técnico B C', estado: 'En proceso', responsableNombre: 'Elena Evaluadora' }),
]);

describe('asistente interno', () => {
  it('resuelve la solicitud y envía el perfil al pod', async () => {
    const { cliente, llamadas } = crearCliente();
    const r = await request(crearApp(reposConLucas(), { asistente: cliente }))
      .post('/api/asistente/chat').set(como()).send({ mensaje: '¿Qué experiencia tiene?', solicitudId: SOLICITUD_DEMO_LUCAS });
    expect(r.status).toBe(200);
    expect(llamadas[0]).toMatchObject({ modo: 'interno', perfil: { candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención' } });
    expect(llamadas[0].perfil?.cvTexto).toContain('3 años de experiencia');
  });

  it('usa la última solicitud del candidato cuando se abre su ficha', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD_DEMO_LUCAS, candidatoId: CANDIDATO.id, candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención', estado: 'En proceso' })]);
    await request(crearApp(repos, { asistente: cliente })).post('/api/asistente/chat').set(como()).send({ mensaje: 'Resume', candidatoId: CANDIDATO.id });
    expect(llamadas[0].perfil).toMatchObject({ candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención' });
  });

  it('enmascara nombres y apellidos en mensaje e historial', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD_DEMO_LUCAS, candidatoNombre: 'Ana Pérez', responsableNombre: 'Li de la Cruz' })]);
    await request(crearApp(repos, { asistente: cliente })).post('/api/asistente/chat').set(como()).send({
      mensaje: 'Ana Pérez y Li de la Cruz revisaron el canal.',
      historial: [{ rol: 'usuario', texto: 'Pérez y Li revisaron el canal.' }],
      solicitudId: SOLICITUD_DEMO_LUCAS,
    });
    expect(llamadas[0].mensaje).toContain('[CANDIDATO]');
    expect(llamadas[0].mensaje).toContain('[RESPONSABLE]');
    expect(llamadas[0].historial?.[0].texto).toContain('[CANDIDATO]');
  });

  it('exige sesión', async () => {
    const r = await request(crearApp(reposConLucas(), { asistente: crearCliente().cliente })).post('/api/asistente/chat').send({ mensaje: 'hola' });
    expect(r.status).toBe(401);
  });
});

describe('asistente público', () => {
  it('responde sin sesión y no envía perfil', async () => {
    const { cliente, llamadas } = crearCliente('Puedes postular en /postular.');
    const r = await request(crearApp(reposEnMemoria(), { asistente: cliente })).post('/api/asistente/publico/chat').send({ mensaje: '¿Cómo postulo?' });
    expect(r.status).toBe(200);
    expect(r.body.respuesta).toContain('/postular');
    expect(llamadas[0].perfil).toBeUndefined();
  });
});
