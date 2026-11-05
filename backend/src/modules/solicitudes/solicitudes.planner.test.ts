import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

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
