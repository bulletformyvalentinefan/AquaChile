import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, JEFATURA, como, evaluacion, postulacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

const hoy = new Date().toISOString().slice(0, 10);

describe('dashboard', () => {
  it('devuelve solo indicadores operativos y de hoy para analista', async () => {
    const repos = reposEnMemoria([
      solicitud({
        id: '20000000-0000-4000-8000-000000000001',
        estado: 'En proceso',
        responsableId: EVALUADORA.id,
        actualizadoEn: new Date().toISOString(),
      }),
      solicitud({
        id: '20000000-0000-4000-8000-000000000002',
        estado: 'Pendiente',
        fechaEntrevista: hoy,
        horaEntrevista: '10:00',
        confirmacion: 'pendiente',
        actualizadoEn: '2026-10-01T00:00:00Z',
      }),
      solicitud({ id: '20000000-0000-4000-8000-000000000003', estado: 'Finalizada' }),
    ]);
    repos.postulacionesDatos.push(
      postulacion({ id: '40000000-0000-4000-8000-000000000001', cargo: 'Operador de planta', estado: 'Pendiente' }),
      postulacion({ id: '40000000-0000-4000-8000-000000000002', cargo: 'Operador de planta', estado: 'Pendiente' }),
      postulacion({ id: '40000000-0000-4000-8000-000000000003', cargo: 'Analista de calidad', estado: 'Pendiente' }),
    );

    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(ANALISTA));

    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      alcance: 'global',
      indicadores: {
        nuevasPostulaciones: 3,
        sinResponsable: 1,
        entrevistasHoy: 1,
        estancadas: 1,
        confirmacionesPendientes: 1,
        cargosNuevos: [
          { cargo: 'Operador de planta', total: 2 },
          { cargo: 'Analista de calidad', total: 1 },
        ],
      },
    });
    expect(r.body.indicadores).toMatchObject({ sinResultado: 1, contratados: 0, rechazados: 0 });
    expect(r.body.indicadores).not.toHaveProperty('totalCandidatos');
    expect(r.body.indicadores).not.toHaveProperty('finalizadas');
  });

  it('cuenta la entrevista de hoy y evita marcar como estancada la que se movió hoy', async () => {
    const repos = reposEnMemoria([
      solicitud({
        estado: 'En proceso',
        responsableId: EVALUADORA.id,
        fechaEntrevista: hoy,
        horaEntrevista: '09:30',
        confirmacion: 'pendiente',
        actualizadoEn: new Date().toISOString(),
      }),
    ]);
    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(ANALISTA));
    expect(r.body.indicadores.entrevistasHoy).toBe(1);
    expect(r.body.indicadores.estancadas).toBe(0);
  });

  it('limita al evaluador a sus casos y devuelve su agenda', async () => {
    const repos = reposEnMemoria([
      solicitud({
        id: '20000000-0000-4000-8000-000000000001',
        estado: 'En proceso',
        responsableId: EVALUADORA.id,
        fechaEntrevista: hoy,
        horaEntrevista: '11:00',
        confirmacion: 'pendiente',
        actualizadoEn: new Date().toISOString(),
      }),
      solicitud({
        id: '20000000-0000-4000-8000-000000000002',
        estado: 'En proceso',
        responsableId: '00000000-0000-4000-8000-000000000099',
      }),
    ]);
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: repos.datos[0].id, estado: 'Borrador' }));

    const r = await request(crearApp(repos)).get('/api/dashboard').set(como(EVALUADORA));

    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      alcance: 'asignado',
      indicadores: {
        evaluacionesPendientes: 1,
        entrevistasHoy: 1,
        confirmacionesPendientes: 1,
        estancadas: 0,
        agenda: [
          {
            id: repos.datos[0].id,
            candidatoNombre: repos.datos[0].candidatoNombre,
            cargo: repos.datos[0].cargo,
            fecha: hoy,
            hora: '11:00',
            confirmacion: 'pendiente',
          },
        ],
      },
    });
    expect(r.body.indicadores.agenda).toHaveLength(1);
  });

  it('entrega a jefatura solo sus requisiciones y postulaciones', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    const propia = await request(app).post('/api/requisiciones').set(como(JEFATURA)).send({
      titulo: 'Operador de planta', cargo: 'Operador de planta', familia: 'Operativo',
    });
    const ajena = await request(app).post('/api/requisiciones').set(como(ANALISTA)).send({
      titulo: 'Analista de calidad', cargo: 'Analista de calidad', familia: 'Profesional',
    });
    expect(propia.status).toBe(201);
    expect(ajena.status).toBe(201);
    repos.postulacionesDatos.push(
      postulacion({ id: '40000000-0000-4000-8000-000000000001', requisicionId: propia.body.id, cargo: 'Operador de planta', estado: 'Pendiente' }),
      postulacion({ id: '40000000-0000-4000-8000-000000000002', requisicionId: ajena.body.id, cargo: 'Analista de calidad', estado: 'Pendiente' }),
    );

    const r = await request(app).get('/api/dashboard').set(como(JEFATURA));

    expect(r.body.alcance).toBe('jefatura');
    expect(r.body.indicadores).toEqual({
      requisicionesEnRevision: 1,
      publicadas: 0,
      postulacionesNuevas: 1,
      cargosNuevos: [{ cargo: 'Operador de planta', total: 1 }],
    });
    expect(r.body.requisiciones).toMatchObject({ total: 1, enRevision: 1, publicadas: 0, cerradas: 0 });
    expect(r.body.requisiciones.items[0]).toMatchObject({
      titulo: 'Operador de planta',
      estado: 'borrador',
      postulacionesNuevas: 1,
    });
    expect(r.body.indicadores).not.toHaveProperty('totalCandidatos');
  });

  it('exige sesión', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/dashboard');
    expect(r.status).toBe(401);
  });
});
