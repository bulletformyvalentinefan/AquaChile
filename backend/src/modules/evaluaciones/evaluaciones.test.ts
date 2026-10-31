import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

const cuerpo = (solicitudId: string, extra: object = {}) => ({
  solicitudId,
  fechaEvaluacion: '2026-10-20',
  resultado: 'Recomendado',
  observaciones: 'Sin observaciones.',
  estado: 'Borrador',
  ...extra,
});

describe('evaluaciones', () => {
  it('lista las evaluaciones de una solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const r = await request(crearApp(repos)).get(`/api/evaluaciones?solicitudId=${repos.datos[0].id}`).set(como(EVALUADORA));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
  });

  it('rechaza registrar una evaluación de una solicitud pendiente', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const r = await request(crearApp(repos)).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id));
    expect(r.status).toBe(409);
  });

  it('rechaza registrar una evaluación de una solicitud finalizada', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'Finalizada' })]);
    const r = await request(crearApp(repos)).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id));
    expect(r.status).toBe(409);
  });

  it('rechaza crear una evaluación con rol analista', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    const r = await request(crearApp(repos)).post('/api/evaluaciones').set(como(ANALISTA)).send(cuerpo(repos.datos[0].id));
    expect(r.status).toBe(403);
  });

  it('finaliza la solicitud al completar la evaluación', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    const r = await request(crearApp(repos))
      .post('/api/evaluaciones')
      .set(como(EVALUADORA))
      .send(cuerpo(repos.datos[0].id, { estado: 'Completada' }));
    expect(r.status).toBe(201);
    expect(repos.datos[0].estado).toBe('Finalizada');
  });

  it('actualiza una evaluación y finaliza la solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const id = repos.evaluacionesDatos[0].id;
    const r = await request(crearApp(repos)).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Completada' });
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('Completada');
    expect(repos.datos[0].estado).toBe('Finalizada');
  });

  it('no permite volver de Completada a Borrador', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id, estado: 'Completada' }));
    const id = repos.evaluacionesDatos[0].id;
    const r = await request(crearApp(repos)).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Borrador' });
    expect(r.status).toBe(409);
  });

  it('responde 404 si la evaluación no existe o el id es inválido', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/evaluaciones/abc').set(como())).status).toBe(404);
    expect((await request(app).get('/api/evaluaciones/30000000-0000-4000-8000-000000000999').set(como())).status).toBe(404);
  });

  it('rechaza una segunda evaluación para la misma solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const r = await request(crearApp(repos)).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id));
    expect(r.status).toBe(409);
  });

  it('rechaza registrar sin sesión', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    const r = await request(crearApp(repos)).post('/api/evaluaciones').send(cuerpo(repos.datos[0].id));
    expect(r.status).toBe(401);
  });
});
