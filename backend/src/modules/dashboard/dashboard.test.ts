import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, CANDIDATO, EVALUADORA, JEFATURA, como, evaluacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

describe('dashboard', () => {
  it('cuenta evaluaciones completadas y datos operativos para analista', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'Pendiente' }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000003', estado: 'Finalizada', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000004', estado: 'Finalizada', responsableId: EVALUADORA.id }),
    ]);
    repos.evaluacionesDatos.push(
      evaluacion({ solicitudId: repos.datos[2].id, estado: 'Completada' }),
      evaluacion({ id: '30000000-0000-4000-8000-000000000002', solicitudId: repos.datos[1].id, estado: 'Borrador' }),
    );
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      alcance: 'global',
      indicadores: {
        totalCandidatos: 1,
        pendientes: 1,
        enProceso: 1,
        finalizadas: 1,
        postulacionesPendientes: 0,
        sinResponsable: 1,
        estancadas: 0,
      },
    });
  });

  it('devuelve ceros cuando no hay solicitudes', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/dashboard').set(como(ANALISTA));
    expect(r.body).toMatchObject({
      alcance: 'global',
      indicadores: {
        totalCandidatos: 1,
        pendientes: 0,
        enProceso: 0,
        finalizadas: 0,
        postulacionesPendientes: 0,
        sinResponsable: 0,
        estancadas: 0,
      },
    });
  });

  it('cuenta todos los candidatos registrados', async () => {
    const repos = reposEnMemoria();
    repos.candidatosDatos.push({ ...CANDIDATO, id: '10000000-0000-4000-8000-000000000002', correo: 'otro@correo.test' });
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(ANALISTA));
    expect(r.body.indicadores.totalCandidatos).toBe(2);
  });

  it('limita al evaluador a sus solicitudes asignadas', async () => {
    const repos = reposEnMemoria([
      solicitud({ id: '20000000-0000-4000-8000-000000000001', estado: 'En proceso', responsableId: EVALUADORA.id }),
      solicitud({ id: '20000000-0000-4000-8000-000000000002', estado: 'En proceso', responsableId: '00000000-0000-4000-8000-000000000099' }),
    ]);
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(EVALUADORA));
    expect(r.body).toEqual({
      alcance: 'asignado',
      indicadores: { asignadas: 1, enProceso: 1, entrevistasSemana: 0, evaluacionesCompletadas: 0 },
    });
  });

  it('entrega a jefatura sus requisiciones y métricas agregadas', async () => {
    const repos = reposEnMemoria([solicitud({ estado: 'En proceso', responsableId: EVALUADORA.id })]);
    const app = crearApp(repos);
    const creada = await request(app).post('/api/requisiciones').set(como(JEFATURA)).send({
      titulo: 'Operador de planta', cargo: 'Operador de planta', familia: 'Operativo',
    });
    expect(creada.status).toBe(201);

    const r = await request(app).get('/api/dashboard').set(como(JEFATURA));
    expect(r.body.alcance).toBe('jefatura');
    expect(r.body.indicadores).toMatchObject({ totalCandidatos: 1, pendientes: 0, enProceso: 1, finalizadas: 0 });
    expect(r.body.requisiciones).toMatchObject({ total: 1, enRevision: 1, publicadas: 0, cerradas: 0 });
    expect(r.body.requisiciones.items[0]).toMatchObject({ titulo: 'Operador de planta', estado: 'borrador' });
  });

  it('exige sesión', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/dashboard');
    expect(r.status).toBe(401);
  });
});
