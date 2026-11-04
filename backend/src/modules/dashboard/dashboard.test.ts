import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { CANDIDATO, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';
import { crearRepoDashboard } from './dashboard.repository.js';

describe('dashboard', () => {
  it('cuenta evaluaciones completadas, no solicitudes cerradas sin evaluación', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'Pendiente' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000003', estado: 'Finalizada' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000004', estado: 'Finalizada' }),
    ]);
    repos.evaluacionesDatos.push(
      evaluacion({ solicitudId: repos.datos[2].id, estado: 'Completada' }),
      evaluacion({ id: '30000000-0000-4000-8000-000000000002', solicitudId: repos.datos[1].id, estado: 'Borrador' }),
    );
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como());
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ totalCandidatos: 1, pendientes: 1, enProceso: 1, finalizadas: 1 });
    const consultar = vi.fn().mockResolvedValue([r.body]);
    await crearRepoDashboard(consultar).obtener();
    expect(consultar).toHaveBeenCalledWith(expect.stringContaining("(select count(*) from evaluaciones where estado = 'Completada')"));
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
