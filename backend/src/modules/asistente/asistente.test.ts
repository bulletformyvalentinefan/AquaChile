import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, JEFATURA, como, documento, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { ChatAsistenteRequest, ClienteAsistente } from './asistente.cliente.js';

const SOLICITUD = '20000000-0000-4000-8000-000000000003';

function crearCliente(respuesta = 'El perfil muestra experiencia en mantenimiento.') {
  const llamadas: ChatAsistenteRequest[] = [];
  const cliente: ClienteAsistente = { chat: vi.fn(async (payload) => { llamadas.push(payload); return { respuesta, modelo: 'test:modelo' }; }) };
  return { cliente, llamadas };
}

function reposConLucas() {
  const repos = reposEnMemoria([
    solicitud({ id: SOLICITUD, candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención', familia: 'Técnico B C', estado: 'En proceso', responsableNombre: 'Elena Evaluadora' }),
  ]);
  repos.documentosDatos.push(documento({
    solicitudId: SOLICITUD,
    tipo: 'cv',
    nombreOriginal: 'cv-lucas.pdf',
    textoExtraido: 'Experiencia laboral\n- 3 años de experiencia en mantenimiento preventivo.',
  }));
  return repos;
}

describe('asistente interno', () => {
  it('resuelve la solicitud y envía el perfil y los archivos de la carpeta al pod', async () => {
    const { cliente, llamadas } = crearCliente();
    const r = await request(crearApp(reposConLucas(), { asistente: cliente }))
      .post('/api/asistente/chat').set(como()).send({ mensaje: '¿Qué experiencia tiene?', solicitudId: SOLICITUD });
    expect(r.status).toBe(200);
    expect(llamadas[0]).toMatchObject({ modo: 'interno', perfil: { candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención' } });
    expect(llamadas[0].perfil?.cvTexto).toContain('3 años de experiencia');
    expect(llamadas[0].perfil?.documentos).toContain('Archivos en la carpeta');
    expect(llamadas[0].perfil?.documentos).toContain('cv-lucas.pdf');
  });

  it('usa la última solicitud del candidato cuando se abre su ficha', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD, candidatoId: CANDIDATO.id, candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención', estado: 'En proceso' })]);
    await request(crearApp(repos, { asistente: cliente })).post('/api/asistente/chat').set(como()).send({ mensaje: 'Resume', candidatoId: CANDIDATO.id });
    expect(llamadas[0].perfil).toMatchObject({ candidatoNombre: 'Lucas Prueba', cargo: 'Técnico de mantención' });
  });

  it('enmascara nombres y apellidos en mensaje e historial', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD, candidatoNombre: 'Ana Pérez', responsableNombre: 'Li de la Cruz' })]);
    await request(crearApp(repos, { asistente: cliente })).post('/api/asistente/chat').set(como()).send({
      mensaje: 'Ana Pérez y Li de la Cruz revisaron el canal.',
      historial: [{ rol: 'usuario', texto: 'Pérez y Li revisaron el canal.' }],
      solicitudId: SOLICITUD,
    });
    expect(llamadas[0].mensaje).toContain('[CANDIDATO]');
    expect(llamadas[0].mensaje).toContain('[RESPONSABLE]');
    expect(llamadas[0].historial?.[0].texto).toContain('[CANDIDATO]');
  });

  it('recorta un CV enorme antes de enviarlo al pod', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD })]);
    repos.documentosDatos.push(documento({
      solicitudId: SOLICITUD,
      tipo: 'cv',
      textoExtraido: 'x'.repeat(50000),
    }));

    const r = await request(crearApp(repos, { asistente: cliente }))
      .post('/api/asistente/chat').set(como()).send({ mensaje: 'Resume', solicitudId: SOLICITUD });

    expect(r.status).toBe(200);
    expect(llamadas[0].perfil?.cvTexto).toHaveLength(30000);
  });

  it('no expone a jefatura una solicitud de otra área', async () => {
    const { cliente } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD, cargo: 'Técnico de mantención', estado: 'En proceso' })]);
    const r = await request(crearApp(repos, { asistente: cliente }))
      .post('/api/asistente/chat').set(como(JEFATURA)).send({ mensaje: 'Resume', solicitudId: SOLICITUD });
    expect(r.status).toBe(404);
  });

  it('permite a jefatura ver una solicitud de su cargo', async () => {
    const { cliente, llamadas } = crearCliente();
    const repos = reposEnMemoria([solicitud({ id: SOLICITUD, cargo: 'Operador de planta', estado: 'En proceso' })]);
    repos.requisiciones.push({ solicitanteId: JEFATURA.id, cargo: 'Operador de planta' } as never);
    const r = await request(crearApp(repos, { asistente: cliente }))
      .post('/api/asistente/chat').set(como(JEFATURA)).send({ mensaje: 'Resume', solicitudId: SOLICITUD });
    expect(r.status).toBe(200);
    expect(llamadas).toHaveLength(1);
  });

  it('responde en modo general sin enviar perfil', async () => {
    const { cliente, llamadas } = crearCliente('Crea una solicitud desde /solicitudes/nueva.');
    const r = await request(crearApp(reposConLucas(), { asistente: cliente }))
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: '¿Cómo creo una solicitud?' });
    expect(r.status).toBe(200);
    expect(llamadas[0]).toMatchObject({ modo: 'interno', mensaje: '¿Cómo creo una solicitud?' });
    expect(llamadas[0].perfil).toBeUndefined();
  });

  it('rechaza una solicitud y un candidato en la misma petición', async () => {
    const r = await request(crearApp(reposConLucas(), { asistente: crearCliente().cliente }))
      .post('/api/asistente/chat')
      .set(como())
      .send({ mensaje: 'Resume', solicitudId: SOLICITUD, candidatoId: CANDIDATO.id });
    expect(r.status).toBe(400);
  });

  it('exige sesión', async () => {
    const r = await request(crearApp(reposConLucas(), { asistente: crearCliente().cliente })).post('/api/asistente/chat').send({ mensaje: 'hola' });
    expect(r.status).toBe(401);
  });
});

describe('conversaciones del asistente', () => {
  it('crea un hilo por solicitud, guarda los mensajes y lo reutiliza', async () => {
    const { cliente, llamadas } = crearCliente('Preguntas sugeridas según el CV.');
    const app = crearApp(reposConLucas(), { asistente: cliente });

    const creada = await request(app).post('/api/asistente/conversaciones').set(como()).send({ solicitudId: SOLICITUD });
    expect(creada.status).toBe(200);
    expect(creada.body.contexto).toMatchObject({ tipo: 'solicitud', archivos: ['cv-lucas.pdf'] });
    const id = creada.body.conversacion.id;

    const enviado = await request(app)
      .post(`/api/asistente/conversaciones/${id}/mensajes`)
      .set(como())
      .send({ mensaje: 'Prepara preguntas de entrevista' });
    expect(enviado.status).toBe(200);
    expect(llamadas[0].perfil?.cvTexto).toContain('3 años de experiencia');

    const repetida = await request(app).post('/api/asistente/conversaciones').set(como()).send({ solicitudId: SOLICITUD });
    expect(repetida.body.conversacion.id).toBe(id);

    const detalle = await request(app).get(`/api/asistente/conversaciones/${id}`).set(como());
    expect(detalle.body.mensajes).toHaveLength(2);
    expect(detalle.body.mensajes[0].texto).toBe('Prepara preguntas de entrevista');
  });

  it('crea un hilo general sin contexto y no envía perfil', async () => {
    const { cliente, llamadas } = crearCliente('Crea la solicitud desde /solicitudes/nueva.');
    const app = crearApp(reposConLucas(), { asistente: cliente });

    const creada = await request(app).post('/api/asistente/conversaciones').set(como()).send({ nueva: true });
    expect(creada.status).toBe(200);
    expect(creada.body.conversacion.contextoTipo).toBe('general');
    expect(creada.body.contexto).toMatchObject({ tipo: 'general', archivos: [] });

    // Un hilo recién creado y vacío no ensucia el historial.
    const vacia = await request(app).get('/api/asistente/conversaciones').set(como());
    expect(vacia.body).toHaveLength(0);

    const enviado = await request(app)
      .post(`/api/asistente/conversaciones/${creada.body.conversacion.id}/mensajes`)
      .set(como())
      .send({ mensaje: '¿Cómo creo una solicitud?' });
    expect(enviado.status).toBe(200);
    expect(llamadas[0].perfil).toBeUndefined();

    // El primer mensaje titula el hilo y el listado indica quién habló último.
    const lista = await request(app).get('/api/asistente/conversaciones').set(como());
    expect(lista.body).toHaveLength(1);
    expect(lista.body[0]).toMatchObject({ titulo: '¿Cómo creo una solicitud?', ultimoRol: 'asistente' });
  });

  it('no expone conversaciones de otro usuario', async () => {
    const app = crearApp(reposConLucas(), { asistente: crearCliente().cliente });
    const creada = await request(app).post('/api/asistente/conversaciones').set(como(ANALISTA)).send({ solicitudId: SOLICITUD });
    const id = creada.body.conversacion.id;

    const ajena = await request(app).get(`/api/asistente/conversaciones/${id}`).set(como(ADMIN));
    expect(ajena.status).toBe(404);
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
