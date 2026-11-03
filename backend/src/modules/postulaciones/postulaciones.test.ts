import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, postulacion, reposEnMemoria } from '../../test/fakes.js';
import { crearRepoPostulaciones } from './postulaciones.repository.js';

const nueva = { nombre: 'Camila Rojas', correo: 'camila@correo.test', telefono: '+56 9 7777 7777', cargo: 'Operador/a de planta', familia: 'Operativo', mensaje: 'Quiero postular', consentimiento: true };

describe('postulaciones', () => {
  it('permite editar una solicitud aceptada con mensaje y CV de longitud máxima', async () => {
    const repos = reposEnMemoria();
    const p = postulacion({ mensaje: 'x'.repeat(1000), cvUrl: 'https://example.com/' + 'a'.repeat(481) });
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA))).status).toBe(200);
    const s = repos.datos[0];
    expect(s.observaciones).toContain(p.mensaje);
    expect(s.observaciones).toContain(p.cvUrl);
    expect(s.observaciones).toBe(`Postulación recibida desde el portal público.\nCV: ${p.cvUrl}\nMensaje: ${p.mensaje}`);
    const r = await request(app).put(`/api/solicitudes/${s.id}`).set(como(ANALISTA)).send({ observaciones: s.observaciones });
    expect(r.status).toBe(200);
    expect(r.body.observaciones).toBe(s.observaciones);
  });
  it('acepta sin antecedentes opcionales', async () => {
    const repos = reposEnMemoria();
    const p = postulacion({
      cvUrl: null,
      mensaje: '',
    });
    repos.postulacionesDatos.push(p);
    const respuesta = await request(crearApp(repos)).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA));
    expect(respuesta.status).toBe(200);
    expect(repos.datos[0].observaciones).toBe('Postulación recibida desde el portal público.');
  });

  it('crea una postulación pública y devuelve un código', async () => {
    const repos = reposEnMemoria();
    const r = await request(crearApp(repos)).post('/api/public/postulaciones').send(nueva);
    expect(r.status).toBe(201);
    expect(r.body.codigo).toHaveLength(8);
    expect(repos.postulacionesDatos[0]).toMatchObject({ nombre: nueva.nombre, estado: 'Pendiente' });
  });

  it('rechaza datos inválidos o sin consentimiento', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/public/postulaciones').send({ ...nueva, correo: 'mal', consentimiento: false });
    expect(r.status).toBe(400);
    expect(r.body.campos.correo).toBeDefined();
    expect(r.body.campos.consentimiento).toBeDefined();
  });

  it('ignora el honeypot sin guardar', async () => {
    const repos = reposEnMemoria();
    expect((await request(crearApp(repos)).post('/api/public/postulaciones').send({ ...nueva, website: 'spam' })).status).toBe(201);
    expect(repos.postulacionesDatos).toHaveLength(0);
  });

  it('exige sesión y pagina con filtros, parámetros validados y orden estable', async () => {
    const repos = reposEnMemoria();
    const consultar = vi.fn().mockResolvedValue([postulacion()]);
    repos.postulaciones = crearRepoPostulaciones(consultar);
    const app = crearApp(repos);
    expect((await request(app).get('/api/postulaciones')).status).toBe(401);
    const r = await request(app).get('/api/postulaciones?estado=Pendiente&limit=50&offset=50').set(como());
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
    expect(consultar).toHaveBeenLastCalledWith(expect.stringContaining('where estado = $1 order by creado_en asc, id asc limit $2 offset $3'), ['Pendiente', 50, 50]);
    await request(app).get('/api/postulaciones').set(como());
    expect(consultar).toHaveBeenLastCalledWith(expect.stringContaining('order by creado_en asc, id asc limit $1 offset $2'), [200, 0]);
    consultar.mockClear();
    const invalida = await request(app).get('/api/postulaciones?limit=201&offset=-1&estado=Invalido').set(como());
    expect(invalida.status).toBe(400);
    expect(invalida.body.campos).toMatchObject({ limit: expect.any(String), offset: expect.any(String), estado: expect.any(String) });
    expect(consultar).not.toHaveBeenCalled();
  });

  it('acepta y rechaza solo con rol autorizado', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion(), postulacion({ id: '40000000-0000-4000-8000-000000000002', correo: 'otro@correo.test' }));
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(EVALUADORA))).status).toBe(403);
    const ok = await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(ANALISTA));
    expect(ok.body.estado).toBe('Aceptada');
    expect(repos.datos).toHaveLength(1);
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[1].id}/rechazar`).set(como(ANALISTA))).body.estado).toBe('Rechazada');
  });
});
