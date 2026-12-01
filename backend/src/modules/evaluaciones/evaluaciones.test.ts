import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

const cuerpo = (solicitudId: string, extra: object = {}) => ({ solicitudId, resultado: 'Recomendado', estado: 'Borrador', ...extra });

describe('evaluaciones', () => {
  it('lista las evaluaciones de una solicitud', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const r = await request(crearApp(repos)).get(`/api/evaluaciones?solicitudId=${repos.datos[0].id}`).set(como(EVALUADORA));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
  });

  it('lista las evaluaciones propias sin filtro para evaluador', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'En proceso', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso', responsableId: ADMIN.id }),
    ]);
    repos.evaluacionesDatos.push(
      evaluacion({ solicitudId: repos.datos[0].id }),
      evaluacion({ id: '30000000-0000-4000-8000-000000000002', solicitudId: repos.datos[1].id }),
    );
    const r = await request(crearApp(repos)).get('/api/evaluaciones').set(como(EVALUADORA));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
    expect(r.body[0].solicitudId).toBe(repos.datos[0].id);
  });

  it('acota las evaluaciones de jefatura a sus cargos', async () => {
    const propia = solicitud({ id: '20000000-0000-4000-8000-000000000101', cargo: 'Operador de planta', estado: 'En proceso', responsableId: EVALUADORA.id });
    const ajena = solicitud({ id: '20000000-0000-4000-8000-000000000102', cargo: 'Analista de datos', estado: 'En proceso', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([propia, ajena]);
    repos.requisiciones.push({ solicitanteId: JEFATURA.id, cargo: 'Operador de planta' } as never);
    repos.evaluacionesDatos.push(
      evaluacion({ solicitudId: propia.id }),
      evaluacion({ id: '30000000-0000-4000-8000-000000000102', solicitudId: ajena.id }),
    );

    const r = await request(crearApp(repos)).get('/api/evaluaciones').set(como(JEFATURA));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
    expect(r.body[0].solicitudId).toBe(propia.id);

    const otra = await request(crearApp(repos)).get(`/api/evaluaciones?solicitudId=${ajena.id}`).set(como(JEFATURA));
    expect(otra.status).toBe(404);
  });

  it('solo permite evaluar una solicitud En proceso', async () => {
    for (const estado of ['Pendiente', 'Finalizada'] as const) {
      const repos = reposEnMemoria([solicitud({ estado, responsableId: EVALUADORA.id })]);
      expect((await request(crearApp(repos)).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id))).status).toBe(409);
    }
  });

  it('deja la solicitud en Entrevista Realizada al completar la evaluación y cierra al enviar el informe', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const app = crearApp(repos);
    const cierre = await request(app).patch(`/api/solicitudes/${repos.datos[0].id}/estado`).set(como(EVALUADORA)).send({ estado: 'Finalizada' });
    expect(cierre.status).toBe(409);
    expect(cierre.body.error).toContain('completa la evaluación y marca el informe como enviado');
    expect(repos.datos[0].estado).toBe('En proceso');
    const r = await request(app).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id, { estado: 'Completada' }));
    expect(r.status).toBe(201);
    expect(repos.datos[0].estado).toBe('En proceso');
    expect(repos.datos[0].etapaPlanner).toBe('Entrevista Realizada');
    const informe = await request(app)
      .patch(`/api/solicitudes/${repos.datos[0].id}/planner`)
      .set(como(EVALUADORA))
      .send({ etapa: 'Informe enviado' });
    expect(informe.status).toBe(200);
    expect(repos.datos[0].estado).toBe('Finalizada');
    expect(repos.datos[0].etapaPlanner).toBe('Informe enviado');
    expect((await request(app).get('/api/dashboard').set(como(EVALUADORA))).body.indicadores.evaluacionesPendientes).toBe(0);
  });

  it('no retrocede la etapa de una evaluación ya completada', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', etapaPlanner: 'Entrevista Realizada', responsableId: EVALUADORA.id })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const app = crearApp(repos);
    const r = await request(app)
      .put(`/api/evaluaciones/${repos.evaluacionesDatos[0].id}`)
      .set(como(EVALUADORA))
      .send({ estado: 'Completada' });
    expect(r.status).toBe(200);
    expect(repos.datos[0]).toMatchObject({ estado: 'En proceso', etapaPlanner: 'Entrevista Realizada' });
  });

  it('actualiza la evaluación y no permite volver a Borrador', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const app = crearApp(repos);
    const id = repos.evaluacionesDatos[0].id;
    expect((await request(app).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Completada' })).status).toBe(200);
    expect(repos.datos[0].estado).toBe('En proceso');
    expect(repos.datos[0].etapaPlanner).toBe('Entrevista Realizada');
    expect((await request(app).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Borrador' })).status).toBe(409);
  });

  it('el evaluador no ve ni modifica evaluaciones de solicitudes ajenas', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: ADMIN.id })]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id }));
    const app = crearApp(repos);
    const id = repos.evaluacionesDatos[0].id;
    expect((await request(app).get(`/api/evaluaciones?solicitudId=${repos.datos[0].id}`).set(como(EVALUADORA))).status).toBe(404);
    expect((await request(app).put(`/api/evaluaciones/${id}`).set(como(EVALUADORA)).send({ estado: 'Completada' })).status).toBe(404);
  });

  it('exige sesión y rol evaluador o admin', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso' })]);
    expect((await request(crearApp(repos)).post('/api/evaluaciones').send(cuerpo(repos.datos[0].id))).status).toBe(401);
    expect((await request(crearApp(repos)).post('/api/evaluaciones').set(como(ANALISTA)).send(cuerpo(repos.datos[0].id))).status).toBe(403);
  });
});

describe('scorecard por competencias', () => {
  const competencias = [
    { competencia: 'Seguridad', nota: 4, evidencia: 'Detuvo una línea por una guarda.' },
    { competencia: 'Trabajo en equipo', nota: 5, evidencia: 'Coordinó mantención y producción.' },
  ];

  it('guarda y devuelve las competencias evaluadas', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const r = await request(crearApp(repos))
      .post('/api/evaluaciones')
      .set(como(EVALUADORA))
      .send(cuerpo(repos.datos[0].id, { competencias }));

    expect(r.status).toBe(201);
    expect(r.body.competencias).toEqual(competencias);
    expect(repos.evaluacionesDatos[0].competencias).toEqual(competencias);
  });

  it('rechaza notas fuera de rango y competencias repetidas', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const app = crearApp(repos);
    expect((await request(app).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id, {
      competencias: [{ competencia: 'Seguridad', nota: 6, evidencia: '' }],
    }))).status).toBe(400);
    expect((await request(app).post('/api/evaluaciones').set(como(EVALUADORA)).send(cuerpo(repos.datos[0].id, {
      competencias: [competencias[0], competencias[0]],
    }))).status).toBe(400);
  });
});
