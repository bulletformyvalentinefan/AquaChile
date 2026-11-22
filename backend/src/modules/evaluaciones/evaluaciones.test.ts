import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

const cuerpo = (solicitudId: string, extra: object = {}) => ({ solicitudId, resultado: 'Recomendado', estado: 'Borrador', ...extra });

describe('evaluaciones', () => {
  it('lista las evaluaciones de una solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const r = await request(crearApp(repos)).get(`/api/evaluaciones?solicitudId=${repos.datos[0].id}`).set(como(EVALUADORA));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
  });

  it('solo permite evaluar una solicitud En proceso', async () => {
    for (const estado of ['Pendiente', 'Finalizada'] as const) {
      const repos = reposEnMemoria([solicitud({ estado })]);
      expect((await request(crearApp(repos)).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id))).status).toBe(409);
    }
  });

  it('finaliza la solicitud al completar la evaluación', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const app = crearApp(repos);
    const cierre = await request(app).patch(`/api/solicitudes/${repos.datos[0].id}/estado`).set(como(EVALUADORA)).send({ estado: 'Finalizada' });
    expect(cierre.status).toBe(409);
    expect(cierre.body.error).toContain('guarda su evaluación como Completada');
    expect(repos.datos[0].estado).toBe('En proceso');
    const r = await request(app).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id, { estado: 'Completada' }));
    expect(r.status).toBe(201);
    expect(repos.datos[0].estado).toBe('Finalizada');
    expect(repos.datos[0].etapaPlanner).toBe('Informe enviado');
    expect((await request(app).get('/api/dashboard').set(como(EVALUADORA))).body.indicadores.evaluacionesCompletadas).toBe(1);
  });

  it('asegura la etapa del Planner al completar una evaluación ya cerrada por el trigger', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'Finalizada', etapaPlanner: 'Entrevista Realizada' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const app = crearApp(repos);
    const r = await request(app)
      .put(`/api/evaluaciones/${repos.evaluacionesDatos[0].id}`)
      .set(como(EVALUADORA))
      .send({ estado: 'Completada' });
    expect(r.status).toBe(200);
    expect(repos.datos[0]).toMatchObject({ estado: 'Finalizada', etapaPlanner: 'Informe enviado' });
  });

  it('actualiza la evaluación y no permite volver a Borrador', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const app = crearApp(repos);
    const id = repos.evaluacionesDatos[0].id;
    expect((await request(app).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Completada' })).status).toBe(200);
    expect(repos.datos[0].estado).toBe('Finalizada');
    expect((await request(app).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Borrador' })).status).toBe(409);
  });

  it('exige sesión y rol evaluador o admin', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    expect((await request(crearApp(repos)).post('/api/evaluaciones').send(cuerpo(repos.datos[0].id))).status).toBe(401);
    expect((await request(crearApp(repos)).post('/api/evaluaciones').set(como(ANALISTA)).send(cuerpo(repos.datos[0].id))).status).toBe(403);
  });
});
