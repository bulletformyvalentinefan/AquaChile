import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, postulacion, reposEnMemoria } from '../../test/fakes.js';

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
    const r = await request(app).put(`/api/solicitudes/${s.id}`).set(como(ANALISTA)).send({ observaciones: s.observaciones });
    expect(r.status).toBe(200);
    expect(r.body.observaciones).toBe(s.observaciones);
  });
  it.each([true, false])('conserva antecedentes al aceptar (con antecedentes: %s)', async (conAntecedentes) => {
    const repos = reposEnMemoria();
    const p = postulacion({
      cvUrl: conAntecedentes ? 'https://example.com/cv.pdf' : null,
      mensaje: conAntecedentes ? 'Experiencia en planta' : '',
    });
    repos.postulacionesDatos.push(p);
    const respuesta = await request(crearApp(repos)).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA));
    expect(respuesta.status).toBe(200);
    expect(repos.datos[0].observaciones).toBe(conAntecedentes
      ? 'Postulación recibida desde el portal público.\nCV: https://example.com/cv.pdf\nMensaje: Experiencia en planta'
      : 'Postulación recibida desde el portal público.');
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

  it('exige sesión para listar y devuelve las pendientes', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion());
    expect((await request(crearApp(repos)).get('/api/postulaciones')).status).toBe(401);
    const r = await request(crearApp(repos)).get('/api/postulaciones?estado=Pendiente').set(como());
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(1);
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
