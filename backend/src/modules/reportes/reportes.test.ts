import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, como, evaluacion, postulacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

describe('Reportes y procesamiento por lote', () => {
  it('devuelve el reporte por familia', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/reportes/familias').set(como());
    expect(r.status).toBe(200);
    expect(r.body[0]).toMatchObject({ familia: 'Operativo', candidatos: 1 });
  });

  it('calcula el puntaje o responde 404 sin evaluaciones', async () => {
    const repos = reposEnMemoria([solicitud()]);
    const app = crearApp(repos);
    expect((await request(app).get(`/api/reportes/candidatos/${CANDIDATO.id}/puntaje`).set(como())).status).toBe(404);
    repos.evaluacionesDatos.push(evaluacion({ estado: 'Completada', resultado: 'Recomendado con observaciones' }));
    const r = await request(app).get(`/api/reportes/candidatos/${CANDIDATO.id}/puntaje`).set(como());
    expect(r.body.puntaje).toBe(70);
  });

  it('procesa postulaciones pendientes en lote', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion(), postulacion({ id: '40000000-0000-4000-8000-000000000002', correo: CANDIDATO.correo }));
    const app = crearApp(repos);
    expect((await request(app).post('/api/postulaciones/procesar-lote').set(como(ADMIN)).send({})).body).toEqual({ aceptadas: 1, omitidas: 1 });
  });

  it('el lote exige rol admin o analista', async () => {
    const { EVALUADORA } = await import('../../test/fakes.js');
    const r = await request(crearApp(reposEnMemoria())).post('/api/postulaciones/procesar-lote').set(como(EVALUADORA)).send({});
    expect(r.status).toBe(403);
    expect(ANALISTA.rol).toBe('analista');
  });
});
