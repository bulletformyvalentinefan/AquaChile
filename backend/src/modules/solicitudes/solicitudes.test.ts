import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, EVALUADORA, como, reposEnMemoria, solicitud } from '../../test/fakes.js';
import type { EstadoSolicitud } from '../../catalogos.js';
import { crearServicioSolicitudes } from './solicitudes.service.js';
import { crearRepoSolicitudes } from './solicitudes.repository.js';

describe('transiciones de solicitudes', () => {
  const casos: [EstadoSolicitud, EstadoSolicitud, number][] = [
    ['Pendiente', 'Pendiente', 409],
    ['Pendiente', 'En proceso', 200],
    ['Pendiente', 'Finalizada', 409],
    ['En proceso', 'Pendiente', 200],
    ['En proceso', 'En proceso', 409],
    ['En proceso', 'Finalizada', 409],
    ['Finalizada', 'Pendiente', 409],
    ['Finalizada', 'En proceso', 409],
    ['Finalizada', 'Finalizada', 409],
  ];
  it.each(casos)('%s → %s devuelve %i', async (desde, hasta, status) => {
    const s = solicitud({ estado: desde, responsableId: EVALUADORA.id });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: hasta });
    expect(r.status).toBe(status);
    expect(repos.datos[0].estado).toBe(status === 200 ? hasta : desde);
  });

  it('no inicia sin responsable y no cambia el estado persistido', async () => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).patch(`/api/solicitudes/${s.id}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' });
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('Asigna un responsable');
    expect(repos.datos[0].estado).toBe('Pendiente');
  });
});

describe('responsable de solicitudes activas', () => {
  it.each([ANALISTA.id, '00000000-0000-4000-8000-000000000099'])('rechaza responsable no habilitado: %s', async (responsableId) => {
    const s = solicitud();
    const repos = reposEnMemoria([s]);
    const app = crearApp(repos);
    const edicion = await request(app).put(`/api/solicitudes/${s.id}`).set(como()).send({ responsableId });
    expect(edicion.status).toBe(400);
    expect(edicion.body.campos.responsableId).toBeDefined();
    const creacion = await request(app).post('/api/solicitudes').set(como()).send({ candidatoId: CANDIDATO.id, cargo: s.cargo, familia: s.familia, responsableId });
    expect(creacion.status).toBe(400);
    expect(repos.datos).toHaveLength(1);
    expect(repos.datos[0].responsableId).toBeNull();
  });

  it('rechaza editar una finalizada sin modificarla', async () => {
    const s = solicitud({ estado: 'Finalizada' });
    const repos = reposEnMemoria([s]);
    const r = await request(crearApp(repos)).put(`/api/solicitudes/${s.id}`).set(como()).send({ observaciones: 'Cambio' });
    expect(r.status).toBe(409);
    expect(repos.datos[0]).toEqual(s);
  });

  it('devuelve 404 para solicitudes inexistentes', async () => {
    const app = crearApp(reposEnMemoria());
    const ruta = `/api/solicitudes/${solicitud().id}`;
    expect((await request(app).get(ruta).set(como())).status).toBe(404);
    expect((await request(app).put(ruta).set(como()).send({ observaciones: 'Cambio' })).status).toBe(404);
    expect((await request(app).patch(`${ruta}/estado`).set(como(ADMIN)).send({ estado: 'En proceso' })).status).toBe(404);
  });

  it('rechaza un candidato inexistente al crear', async () => {
    const repos = reposEnMemoria();
    const r = await request(crearApp(repos)).post('/api/solicitudes').set(como()).send({ candidatoId: solicitud().id, cargo: 'Operador', familia: 'Operativo' });
    expect(r.status).toBe(400);
    expect(r.body.campos.candidatoId).toBeDefined();
    expect(repos.datos).toHaveLength(0);
  });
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

  it('rechaza cambios concurrentes de estado y responsable sin dejar una solicitud activa sin responsable', async () => {
    for (const iniciarPrimero of [true, false]) {
      const s = solicitud({ responsableId: EVALUADORA.id });
      const repos = reposEnMemoria([s]);
      const servicio = crearServicioSolicitudes(repos);
      const iniciar = () => servicio.cambiarEstado(s.id, 'En proceso');
      const desasignar = () => servicio.actualizar(s.id, { responsableId: null });
      const resultados = await Promise.allSettled(iniciarPrimero ? [iniciar(), desasignar()] : [desasignar(), iniciar()]);
      expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const conflicto = resultados.find((r) => r.status === 'rejected');
      expect(conflicto).toMatchObject({ reason: { status: 409 } });
      expect(repos.datos[0].estado === 'En proceso' && !repos.datos[0].responsableId).toBe(false);
    }

    const consultar = vi.fn().mockResolvedValue([]);
    const repo = crearRepoSolicitudes(consultar);
    expect(await repo.actualizar(solicitud().id, { estado: 'En proceso' }, solicitud())).toBeNull();
    expect(consultar).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('where id = $2 and estado = $3 and responsable_id is not distinct from $4::uuid'),
      ['En proceso', solicitud().id, 'Pendiente', null],
    );
  });
});
