import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

const mover = (app: ReturnType<typeof crearApp>, id: string, body: object, usuario = ADMIN) =>
  request(app).patch(`/api/solicitudes/${id}/planner`).set(como(usuario)).send(body);

describe('Planner', () => {
  it('exige fecha de entrevista al agendar', async () => {
    const repos = reposEnMemoria([solicitud({ responsableId: '00000000-0000-4000-8000-000000000003' })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, { etapa: 'Entrevista Agendada' });
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('fecha de entrevista');
    expect(repos.datos[0].etapaPlanner).toBe('Evaluación Recibida');
  });

  it('persiste etapa, fecha y estado al agendar', async () => {
    const repos = reposEnMemoria([solicitud({ responsableId: '00000000-0000-4000-8000-000000000003' })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, {
      etapa: 'Entrevista Agendada',
      fechaEntrevista: '2026-10-10',
    });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-10-10',
      estado: 'En proceso',
    });
    expect(repos.datos[0].etapaPlanner).toBe('Entrevista Agendada');
  });

  it('no marca el informe como enviado sin evaluación completada', async () => {
    const repos = reposEnMemoria([solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Realizada',
      fechaEntrevista: '2026-10-10',
      responsableId: '00000000-0000-4000-8000-000000000003',
    })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, { etapa: 'Informe enviado' });
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('Completa la evaluación');

    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id, estado: 'Completada' }));
    const ok = await mover(crearApp(repos), repos.datos[0].id, { etapa: 'Informe enviado' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ etapaPlanner: 'Informe enviado', estado: 'Finalizada' });
  });

  it('permite corregir hacia atrás solo al admin', async () => {
    const repos = reposEnMemoria([
      solicitud({ estado: 'En proceso', etapaPlanner: 'Entrevista Agendada', fechaEntrevista: '2026-10-10', responsableId: '00000000-0000-4000-8000-000000000003' }),
    ]);
    const app = crearApp(repos);
    expect((await mover(app, repos.datos[0].id, { etapa: 'Evaluación Recibida' }, ANALISTA)).status).toBe(409);
    const r = await mover(app, repos.datos[0].id, { etapa: 'Evaluación Recibida' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ etapaPlanner: 'Evaluación Recibida', estado: 'Pendiente' });
  });

  it('el evaluador puede mover su solicitud a Entrevista Agendada', async () => {
    const repos = reposEnMemoria([solicitud({ responsableId: EVALUADORA.id })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, {
      etapa: 'Entrevista Agendada',
      fechaEntrevista: '2026-10-10',
    }, EVALUADORA);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ etapaPlanner: 'Entrevista Agendada', estado: 'En proceso' });
    expect(repos.datos[0].etapaPlanner).toBe('Entrevista Agendada');
  });

  it('el evaluador mueve su entrevista agendada a realizada', async () => {
    const repos = reposEnMemoria([solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2026-10-10',
      responsableId: EVALUADORA.id,
    })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, { etapa: 'Entrevista Realizada' }, EVALUADORA);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ etapaPlanner: 'Entrevista Realizada', estado: 'En proceso' });
  });

  it('no marca como realizada una entrevista futura', async () => {
    const repos = reposEnMemoria([solicitud({
      estado: 'En proceso',
      etapaPlanner: 'Entrevista Agendada',
      fechaEntrevista: '2999-01-01',
      responsableId: EVALUADORA.id,
    })]);
    const r = await mover(crearApp(repos), repos.datos[0].id, { etapa: 'Entrevista Realizada' }, EVALUADORA);
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('aún no ha ocurrido');
    expect(repos.datos[0].etapaPlanner).toBe('Entrevista Agendada');
  });

  it('exige sesión', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${repos.datos[0].id}/planner`).send({ etapa: 'Entrevista Agendada' });
    expect(r.status).toBe(401);
  });
});
