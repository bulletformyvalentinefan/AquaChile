import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, CANDIDATO, EVALUADORA, JEFATURA, como, documento, evaluacion, postulacion, reposEnMemoria, solicitud } from '../../test/fakes.js';

describe('expediente', () => {
  it('entrega el timeline y los documentos al equipo', async () => {
    const repos = reposEnMemoria([solicitud({ id: '20000000-0000-4000-8000-000000000009', candidatoId: CANDIDATO.id, estado: 'En proceso', responsableId: EVALUADORA.id })]);
    repos.documentosDatos.push(documento({ solicitudId: '20000000-0000-4000-8000-000000000009', tipo: 'cv', nombreOriginal: 'cv.pdf' }));
    repos.evaluacionesDatos.push(evaluacion({ solicitudId: '20000000-0000-4000-8000-000000000009' }));
    repos.postulacionesDatos.push(postulacion({ correo: CANDIDATO.correo }));

    const r = await request(crearApp(repos)).get(`/api/candidatos/${CANDIDATO.id}/expediente`).set(como(ANALISTA));
    expect(r.status).toBe(200);
    expect(r.body.candidato.nombre).toBe(CANDIDATO.nombre);
    expect(r.body.solicitudes).toHaveLength(1);
    expect(r.body.documentos[0].nombreOriginal).toBe('cv.pdf');
    expect(r.body.proximaAccion).toBe('Agendar entrevista');
  });

  it('oculta mensajes y timeline a jefatura', async () => {
    const repos = reposEnMemoria([solicitud({ candidatoId: CANDIDATO.id })]);
    const r = await request(crearApp(repos)).get(`/api/candidatos/${CANDIDATO.id}/expediente`).set(como(JEFATURA));
    expect(r.status).toBe(200);
    expect(r.body.mensajes).toEqual([]);
    expect(r.body.timeline).toEqual([]);
  });
});
