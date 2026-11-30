import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, como, reposEnMemoria } from '../../test/fakes.js';

const cuerpo = {
  titulo: 'Operador de planta',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  headcount: 2,
  prioridad: 'alta',
  descripcion: 'Turno de planta',
};

describe('S1 requisiciones', () => {
  it('crea, aprueba y publica una requisición', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    const creada = await request(app).post('/api/requisiciones').set(como(ADMIN)).send(cuerpo);
    expect(creada.status).toBe(201);
    expect(creada.body.estado).toBe('borrador');

    const id = creada.body.id;
    expect((await request(app).post(`/api/requisiciones/${id}/enviar`).set(como(ANALISTA)).send({})).body.estado).toBe('pendiente');
    expect((await request(app).post(`/api/requisiciones/${id}/aprobar`).set(como(ADMIN)).send({ comentario: 'ok' })).body.estado).toBe('aprobada');
    expect((await request(app).post(`/api/requisiciones/${id}/publicar`).set(como(ADMIN)).send({})).body.estado).toBe('publicada');

    const publicas = await request(app).get('/api/public/empleos');
    expect(publicas.body).toHaveLength(1);
    expect(publicas.body[0]).toMatchObject({ titulo: cuerpo.titulo, estado: 'publicada' });
    // No expone identificadores ni nombres del personal interno.
    expect(publicas.body[0]).not.toHaveProperty('solicitanteId');
    expect(publicas.body[0]).not.toHaveProperty('solicitanteNombre');
    expect(publicas.body[0]).not.toHaveProperty('analistaId');
    expect(publicas.body[0]).not.toHaveProperty('analistaNombre');
    expect(publicas.body[0]).not.toHaveProperty('motivoRechazo');
  });

  it('publica la oferta con ubicación, modalidad, funciones y sueldo', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    const creada = await request(app).post('/api/requisiciones').set(como(ADMIN)).send({
      ...cuerpo,
      ubicacion: 'Calbuco',
      modalidad: 'hibrida',
      funciones: 'Operar la línea de proceso.',
      requisitos: 'Enseñanza media completa.',
      beneficios: 'Seguro complementario.',
      sueldoRango: '$850.000 - $1.100.000',
    });
    expect(creada.status).toBe(201);
    const id = creada.body.id;
    await request(app).post(`/api/requisiciones/${id}/enviar`).set(como(ANALISTA)).send({});
    await request(app).post(`/api/requisiciones/${id}/aprobar`).set(como(ADMIN)).send({});
    const publicada = await request(app).post(`/api/requisiciones/${id}/publicar`).set(como(ADMIN)).send({});
    expect(publicada.body.fechaPublicacion).toBeTruthy();

    const publica = await request(app).get(`/api/public/empleos/${id}`);
    expect(publica.body).toMatchObject({
      ubicacion: 'Calbuco',
      modalidad: 'hibrida',
      funciones: 'Operar la línea de proceso.',
      requisitos: 'Enseñanza media completa.',
      beneficios: 'Seguro complementario.',
      sueldoRango: '$850.000 - $1.100.000',
    });

    const filtrada = await request(app).get('/api/public/empleos?familia=Operativo');
    expect(filtrada.body).toHaveLength(1);
    const vacia = await request(app).get('/api/public/empleos?familia=Administrativo');
    expect(vacia.body).toHaveLength(0);
  });

  it('exige motivo al rechazar y no publica sin aprobación', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    const creada = await request(app).post('/api/requisiciones').set(como(ADMIN)).send(cuerpo);
    const id = creada.body.id;
    expect((await request(app).post(`/api/requisiciones/${id}/publicar`).set(como(ADMIN)).send({})).status).toBe(409);
    await request(app).post(`/api/requisiciones/${id}/enviar`).set(como(ANALISTA)).send({});
    expect((await request(app).post(`/api/requisiciones/${id}/rechazar`).set(como(ADMIN)).send({ comentario: '' })).status).toBe(400);
    expect((await request(app).post(`/api/requisiciones/${id}/rechazar`).set(como(ADMIN)).send({ comentario: 'Falta presupuesto' })).body.estado).toBe('borrador');
  });

  it('la jefatura envía solo su propia requisición y no aprueba', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    const propia = await request(app).post('/api/requisiciones').set(como(JEFATURA)).send(cuerpo);
    const ajena = await request(app).post('/api/requisiciones').set(como(ANALISTA)).send(cuerpo);

    expect((await request(app).post(`/api/requisiciones/${propia.body.id}/enviar`).set(como(JEFATURA)).send({})).body.estado).toBe('pendiente');
    expect((await request(app).post(`/api/requisiciones/${ajena.body.id}/enviar`).set(como(JEFATURA)).send({})).status).toBe(404);
    expect((await request(app).post(`/api/requisiciones/${propia.body.id}/aprobar`).set(como(JEFATURA)).send({})).status).toBe(403);
  });

  it('versiona perfiles y no edita uno aprobado', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    // Lectura para evaluar; escritura solo admin y jefatura.
    expect((await request(app).get('/api/perfiles').set(como(EVALUADORA))).status).toBe(200);
    expect((await request(app).post('/api/perfiles').set(como(ANALISTA)).send({
      cargo: 'Operador de planta',
      familia: 'Operativo',
      competencias: [],
      tests: [],
      preguntas: [],
    })).status).toBe(403);
    const perfil = await request(app).post('/api/perfiles').set(como(JEFATURA)).send({
      cargo: 'Operador de planta',
      familia: 'Operativo',
      competencias: ['Seguridad'],
      tests: [],
      preguntas: ['¿Cómo cuidas la seguridad?'],
    });
    expect(perfil.status).toBe(201);
    expect(perfil.body.version).toBe(1);
    expect((await request(app).get('/api/perfiles').set(como(JEFATURA))).status).toBe(200);
    expect((await request(app).post(`/api/perfiles/${perfil.body.id}/aprobar`).set(como(JEFATURA)).send({})).body.estado).toBe('aprobado');
    expect((await request(app).put(`/api/perfiles/${perfil.body.id}`).set(como(JEFATURA)).send({ cargo: 'Operador de planta', familia: 'Operativo' })).status).toBe(409);
  });
});
