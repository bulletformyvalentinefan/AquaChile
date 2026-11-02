import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, EVALUADORA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';

describe('responsable de solicitudes activas', () => {
  it('rechaza quitar al responsable después de iniciar la solicitud', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' })).status).toBe(200);
    const r = await request(app).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: null });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toMatchObject({ estado: 'En proceso', responsableId: EVALUADORA.id });
  });

  it.each([{ observaciones: 'Revisión' }, { responsableId: ADMIN.id }])('permite editar sin desasignar: %j', async (cambios) => {
    const s = solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send(cambios);
    expect(r.status).toBe(200);
    expect(repos.datos[0]).toMatchObject(cambios);
    expect(repos.datos[0].responsableId).toBeTruthy();
  });

  it('permite desasignar una solicitud pendiente', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: null });
    expect(r.status).toBe(200);
    expect(repos.datos[0].responsableId).toBeNull();
  });
});
