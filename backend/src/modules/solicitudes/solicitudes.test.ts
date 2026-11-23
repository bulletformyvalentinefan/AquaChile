import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, EVALUADORA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { EstadoSolicitud } from '../../catalogos.js';

describe('transiciones de solicitudes', () => {
  const casos: [EstadoSolicitud, EstadoSolicitud, number][] = [
    ['Pendiente', 'En proceso', 200],
    ['Pendiente', 'Finalizada', 409],
    ['En proceso', 'Pendiente', 200],
    ['En proceso', 'Finalizada', 409],
    ['Finalizada', 'Pendiente', 409],
  ];
  it.each(casos)('%s → %s devuelve %i', async (desde, hasta, status) => {
    const s = solicitud({ estado: desde, responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: hasta });
    expect(r.status).toBe(status);
    expect(repos.datos[0].estado).toBe(status === 200 ? hasta : desde);
  });

  it('no inicia sin responsable', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' });
    expect(r.status).toBe(409);
    expect(repos.datos[0].estado).toBe('Pendiente');
  });
});

describe('responsable de solicitudes activas', () => {
  it('rechaza un responsable no habilitado', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: ANALISTA.id });
    expect(r.status).toBe(400);
    expect(repos.datos[0].responsableId).toBeNull();
  });

  it('rechaza editar una finalizada', async () => {
    const s = solicitud({ estado: 'Finalizada' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ observaciones: 'Cambio' });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toEqual(s);
  });

  it('rechaza quitar al responsable después de iniciar', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' })).status).toBe(200);
    const r = await request(app).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId: null });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toMatchObject({ estado: 'En proceso', responsableId: EVALUADORA.id });
  });
});

describe('correos del flujo de entrevista', () => {
  it('reagenda con invitación .ics y SEQUENCE incrementado', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-12-01', hora: '14:00', calendario: 'local' });

    expect(r.status).toBe(200);
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'entrevista_reagendada' });
    expect(String(mensaje?.metadata.ics)).toContain('DTSTART:20261201T170000Z');
    expect(String(mensaje?.metadata.ics)).toContain('SEQUENCE:1');
    expect(repos.mensajesCola.find((m) => m.destinatario === EVALUADORA.correo)).toMatchObject({ plantilla: 'entrevista_reagendada' });
  });

  it('cancela con METHOD:CANCEL y limpia la fecha', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id, fechaEntrevista: '2026-11-25', horaEntrevista: '10:00' });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .delete(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA));

    expect(r.status).toBe(200);
    expect(repos.datos[0].fechaEntrevista).toBeNull();
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'entrevista_cancelada' });
    expect(String(mensaje?.metadata.ics)).toContain('METHOD:CANCEL');
  });

  it('pide antecedentes al correo del candidato', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .post(`/api/solicitudes/${s.id}/solicitar-datos`)
      .set(como(ANALISTA))
      .send({ detalle: 'Necesitamos tu certificado de antecedentes.', documentos: ['Certificado de antecedentes'] });

    expect(r.status).toBe(202);
    const mensaje = repos.mensajesCola.find((m) => m.destinatario === 'pedro@correo.test');
    expect(mensaje).toMatchObject({ plantilla: 'informacion_adicional' });
    expect(mensaje?.cuerpo).toContain('Certificado de antecedentes');
  });

  it('rechaza pedir antecedentes sin detalle', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .post(`/api/solicitudes/${s.id}/solicitar-datos`)
      .set(como(ANALISTA))
      .send({ detalle: 'corto' });

    expect(r.status).toBe(400);
    expect(repos.mensajesCola).toHaveLength(0);
  });

  it('rechaza una hora de entrevista fuera de rango', async () => {
    const s = solicitud({ responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);

    const r = await request(crearApp(repos))
      .patch(`/api/solicitudes/${s.id}/entrevista`)
      .set(como(ANALISTA))
      .send({ fecha: '2026-12-01', hora: '25:99', calendario: 'local' });

    expect(r.status).toBe(400);
    expect(r.body.campos.hora).toBeDefined();
  });
});
