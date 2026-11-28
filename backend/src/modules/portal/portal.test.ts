import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, como, postulacion, reposEnMemoria } from '../../test/fakes.js';

describe('portal del candidato', () => {
  it('genera un token y permite consultar el estado', async () => {
    const repos = reposEnMemoria();
    const p = postulacion({ estado: 'Aceptada' });
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);

    const acceso = await request(app).post(`/api/postulaciones/${p.id}/acceso`).set(como(ANALISTA));
    expect(acceso.status).toBe(201);
    expect(acceso.body.token).toBeTruthy();

    const mi = await request(app).get(`/api/public/mi-postulacion/${acceso.body.token}`);
    expect(mi.status).toBe(200);
    expect(mi.body.postulacion).toMatchObject({ id: p.id, estado: 'Aceptada' });
  });

  it('registra una solicitud de derechos', async () => {
    const repos = reposEnMemoria();
    const p = postulacion();
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);
    const acceso = await request(app).post(`/api/postulaciones/${p.id}/acceso`).set(como(ANALISTA));
    const r = await request(app).post(`/api/public/mi-postulacion/${acceso.body.token}/derechos`).send({ tipo: 'acceso', detalle: 'Quiero mis datos' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ tipo: 'acceso', estado: 'pendiente' });
  });

  it('rechaza un token inválido', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/public/mi-postulacion/no-existe');
    expect(r.status).toBe(404);
  });
});
