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

describe('orden del listado', () => {
  it('ordena por creación con orden=creado y por fecha de solicitud por defecto', async () => {
    const antigua = solicitud({
      id: '20000000-0000-4000-8000-000000000101',
      cargo: 'Antigua',
      fechaSolicitud: '2026-09-01',
      creadoEn: '2026-10-20T00:00:00Z',
    });
    const nueva = solicitud({
      id: '20000000-0000-4000-8000-000000000102',
      cargo: 'Nueva',
      fechaSolicitud: '2026-10-10',
      creadoEn: '2026-10-01T00:00:00Z',
    });
    const app = crearApp(reposEnMemoria([antigua, nueva]));

    const porFecha = await request(app).get('/api/solicitudes').set(como());
    expect(porFecha.body.map((s: { cargo: string }) => s.cargo)).toEqual(['Nueva', 'Antigua']);

    const porCreacion = await request(app).get('/api/solicitudes?orden=creado').set(como());
    expect(porCreacion.body.map((s: { cargo: string }) => s.cargo)).toEqual(['Antigua', 'Nueva']);
  });
});
