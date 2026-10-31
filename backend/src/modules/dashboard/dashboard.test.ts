import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { CANDIDATO, como, reposEnMemoria, solicitud } from '../../test/fakes.js';

describe('dashboard', () => {
  it('devuelve los indicadores calculados por estado', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'Pendiente' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000003', estado: 'Finalizada' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000004', estado: 'Finalizada' }),
    ]);
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como());
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ totalCandidatos: 1, pendientes: 1, enProceso: 1, finalizadas: 2 });
  });

  it('devuelve ceros cuando no hay solicitudes', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/dashboard').set(como());
    expect(r.body).toEqual({ totalCandidatos: 1, pendientes: 0, enProceso: 0, finalizadas: 0 });
  });

  it('cuenta todos los candidatos registrados', async () => {
    const repos = reposEnMemoria();
    repos.candidatosDatos.push({ ...CANDIDATO, id: '10000000-0000-4000-8000-000000000002', correo: 'otro@correo.test' });
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como());
    expect(r.body.totalCandidatos).toBe(2);
  });

  it('exige sesión', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/dashboard');
    expect(r.status).toBe(401);
  });
});
