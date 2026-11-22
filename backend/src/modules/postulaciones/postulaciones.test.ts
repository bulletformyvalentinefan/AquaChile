import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, EVALUADORA, como, postulacion, reposEnMemoria } from '../../test/fakes.js';

const nueva = { nombre: 'Camila Rojas', correo: 'camila@correo.test', telefono: '+56 9 7777 7777', cargo: 'Operador/a de planta', familia: 'Operativo', mensaje: 'Quiero postular', consentimiento: true };

describe('postulaciones', () => {
  it('permite editar una solicitud aceptada con mensaje y CV', async () => {
    const repos = reposEnMemoria();
    const p = postulacion({ mensaje: 'x'.repeat(1000), cvUrl: 'https://example.com/' + 'a'.repeat(481) });
    repos.postulacionesDatos.push(p);
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${p.id}/aceptar`).set(como(ANALISTA))).status).toBe(200);
    const s = repos.datos[0];
    expect(s.observaciones).toBe(`Postulación recibida desde el portal público.\nCV: ${p.cvUrl}\nMensaje: ${p.mensaje}`);
    expect(repos.documentosDatos[0]).toMatchObject({ solicitudId: s.id, tipo: 'cv', url: p.cvUrl });
    expect(repos.outboxDatos.map((o) => o.operation)).toEqual(['crear_carpeta_sharepoint', 'crear_tarea_planner']);
    expect((await request(app).put(`/api/solicitudes/${s.id}`).set(como(ANALISTA)).send({ observaciones: s.observaciones })).status).toBe(200);
  });

  it('crea una postulación pública y devuelve un código', async () => {
    const repos = reposEnMemoria();
    const r = await request(crearApp(repos)).post('/api/public/postulaciones').send(nueva);
    expect(r.status).toBe(201);
    expect(r.body.codigo).toHaveLength(8);
    expect(repos.postulacionesDatos[0]).toMatchObject({ nombre: nueva.nombre, estado: 'Pendiente' });
    expect(repos.mensajesCola[0]).toMatchObject({ plantilla: 'postulacion_recibida', destinatario: nueva.correo });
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

  it('acepta y rechaza solo con rol autorizado', async () => {
    const repos = reposEnMemoria();
    repos.postulacionesDatos.push(postulacion(), postulacion({ id: '40000000-0000-4000-8000-000000000002', correo: 'otro@correo.test' }));
    const app = crearApp(repos);
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(EVALUADORA))).status).toBe(403);
    const ok = await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[0].id}/aceptar`).set(como(ANALISTA));
    expect(ok.body.estado).toBe('Aceptada');
    expect((await request(app).patch(`/api/postulaciones/${repos.postulacionesDatos[1].id}/rechazar`).set(como(ANALISTA))).body.estado).toBe('Rechazada');
  });
});
