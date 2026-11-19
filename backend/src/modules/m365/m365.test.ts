import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, JEFATURA, como, reposEnMemoria } from '../../test/fakes.js';
import type { ClienteM365, WorkspaceM365 } from './m365.model.js';

const WORKSPACE = {
  nombre: 'AquaChile demo',
  tenantDominio: 'demo.onmicrosoft.com',
  siteId: 'sitio,uno,dos',
  driveId: 'drive-1',
  plannerGroupId: 'grupo-1',
  plannerPlanId: 'plan-1',
  organizerId: 'reclutamiento@demo.cl',
};

function clienteFalso(): ClienteM365 {
  return {
    async probar() {
      return {
        ok: true,
        modo: 'mock',
        comprobaciones: [{ nombre: 'Sitio', ok: true, detalle: 'ok' }],
      };
    },
    async listarTareas(_workspace: WorkspaceM365) {
      return [{
        id: 't1',
        titulo: 'Entrevista',
        bucketId: 'b1',
        bucketNombre: 'Entrevista Agendada',
        porcentaje: 50,
        inicio: null,
        vencimiento: null,
        creado: '2026-11-19T00:00:00Z',
      }];
    },
    async listarItems() {
      return [{
        id: 'i1',
        nombre: 'CV.pdf',
        esCarpeta: false,
        tamano: 10,
        url: 'https://demo.sharepoint.com/CV.pdf',
        modificado: '2026-11-19T00:00:00Z',
      }];
    },
    async listarReuniones() {
      return [{
        id: 'r1',
        asunto: 'Entrevista',
        inicio: '2026-11-20T14:00:00Z',
        fin: '2026-11-20T15:00:00Z',
        urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo',
        urlWeb: null,
      }];
    },
  };
}

const app = () => crearApp(reposEnMemoria(), { clienteM365: clienteFalso() });

describe('/api/m365', () => {
  it('exige sesión', async () => {
    const r = await request(app()).get('/api/m365/estado');
    expect(r.status).toBe(401);
  });

  it('devuelve el estado sin workspace configurado', async () => {
    const r = await request(app()).get('/api/m365/estado').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ modo: 'mock', credencialesConfiguradas: false, workspace: null });
  });

  it('solo admin configura el workspace', async () => {
    const r = await request(app()).put('/api/m365/workspace').set(como(ANALISTA)).send(WORKSPACE);
    expect(r.status).toBe(403);
  });

  it('valida el workspace', async () => {
    const r = await request(app())
      .put('/api/m365/workspace')
      .set(como(ADMIN))
      .send({ ...WORKSPACE, siteId: '' });
    expect(r.status).toBe(400);
    expect(r.body.campos.siteId).toContain('site_id');
  });

  it('guarda el workspace y lo devuelve en el estado', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });

    const guardado = await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);
    expect(guardado.status).toBe(200);
    expect(guardado.body).toMatchObject({ siteId: 'sitio,uno,dos', plannerPlanId: 'plan-1' });

    const estado = await request(servidor).get('/api/m365/estado').set(como(ADMIN));
    expect(estado.body.workspace.siteId).toBe('sitio,uno,dos');
  });

  it('no prueba la conexión sin workspace', async () => {
    const r = await request(app()).post('/api/m365/probar').set(como(ADMIN));
    expect(r.status).toBe(409);
  });

  it('prueba la conexión guardada', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).post('/api/m365/probar').set(como(ADMIN));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, comprobaciones: [{ nombre: 'Sitio' }] });
  });

  it('jefatura no puede ver el estado ni leer datos de M365', async () => {
    const servidor = app();
    expect((await request(servidor).get('/api/m365/estado').set(como(JEFATURA))).status).toBe(403);
    expect((await request(servidor).get('/api/m365/planner/tareas').set(como(JEFATURA))).status).toBe(403);
  });

  it('no lista tareas sin plan configurado', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send({
      ...WORKSPACE,
      plannerPlanId: '',
      plannerGroupId: '',
    });

    const r = await request(servidor).get('/api/m365/planner/tareas').set(como(ANALISTA));
    expect(r.status).toBe(409);
  });

  it('lista tareas con enlace a Planner', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).get('/api/m365/planner/tareas').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body[0].url).toContain('tasks.office.com/demo.onmicrosoft.com');
    expect(r.body[0].url).toContain('taskId=t1');
  });

  it('rechaza rutas con retroceso', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .get('/api/m365/sharepoint/items')
      .query({ ruta: '../secreto' })
      .set(como(ANALISTA));
    expect(r.status).toBe(400);
  });

  it('limita el rango de reuniones a 31 días', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor)
      .get('/api/m365/reuniones')
      .query({ desde: '2026-01-01', hasta: '2026-03-01' })
      .set(como(ANALISTA));
    expect(r.status).toBe(400);
  });

  it('lista reuniones de Teams', async () => {
    const repos = reposEnMemoria();
    const servidor = crearApp(repos, { clienteM365: clienteFalso() });
    await request(servidor).put('/api/m365/workspace').set(como(ADMIN)).send(WORKSPACE);

    const r = await request(servidor).get('/api/m365/reuniones').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body[0].urlReunion).toContain('teams.microsoft.com');
  });
});
