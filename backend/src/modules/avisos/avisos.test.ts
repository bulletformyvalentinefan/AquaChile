import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ANALISTA, clienteM365Falso, como, reposEnMemoria } from '../../test/fakes.js';

const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
const nueva = {
  nombre: 'Camila Rojas',
  correo: 'camila@correo.test',
  telefono: '+56 9 7777 7777',
  cargo: 'Operador/a de planta',
  familia: 'Operativo',
  mensaje: 'Quiero postular',
  cv: { nombre: 'cv.pdf', base64: pdf.toString('base64') },
  consentimiento: true,
};

describe('avisos internos', () => {
  async function appConM365(repos: ReturnType<typeof reposEnMemoria>) {
    await repos.m365.guardar({ nombre: 'Demo', tenantDominio: 'demo.onmicrosoft.com', siteId: 's', driveId: 'd' });
    return crearApp(repos, { clienteM365: clienteM365Falso() });
  }

  it('lista, resume y marca avisos del usuario', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);
    repos.avisosDatos.push({
      id: 'a1000000-0000-4000-8000-000000000001',
      usuarioId: ANALISTA.id,
      tipo: 'postulacion_nueva',
      titulo: 'Nueva postulación recibida',
      cuerpo: 'Camila postuló a Operador.',
      enlace: '/postulaciones',
      leida: false,
      clave: null,
      creadoEn: '2026-11-27T00:00:00Z',
    });

    expect((await request(app).get('/api/avisos').set(como(ANALISTA))).body).toHaveLength(1);
    expect((await request(app).get('/api/avisos/resumen').set(como(ANALISTA))).body).toMatchObject({
      noLeidos: 1,
      total: 1,
    });

    expect(
      (await request(app).patch('/api/avisos/a1000000-0000-4000-8000-000000000001/leida').set(como(ANALISTA))).status,
    ).toBe(204);
    expect((await request(app).get('/api/avisos/resumen').set(como(ANALISTA))).body.noLeidos).toBe(0);

    expect((await request(app).post('/api/avisos/leer-todas').set(como(ANALISTA))).body).toEqual({ actualizadas: 0 });
  });

  it('guarda preferencias de campanita y correo', async () => {
    const repos = reposEnMemoria();
    const app = crearApp(repos);

    expect((await request(app).get('/api/avisos/preferencias').set(como(ANALISTA))).body).toMatchObject({
      campanita: true,
      correo: true,
      correoUsuario: ANALISTA.correo,
    });

    const r = await request(app)
      .put('/api/avisos/preferencias')
      .set(como(ANALISTA))
      .send({ campanita: false, correo: true, correoDestino: 'avisos@demo.cl' });

    expect(r.body).toMatchObject({ campanita: false, correo: true, correoDestino: 'avisos@demo.cl' });
  });

  it('avisa al analista por campanita y correo al recibir una postulación', async () => {
    const repos = reposEnMemoria();
    const app = await appConM365(repos);

    expect((await request(app).post('/api/public/postulaciones').send(nueva)).status).toBe(201);

    expect(repos.avisosDatos.filter((a) => a.usuarioId === ANALISTA.id)).toHaveLength(1);
    expect(repos.mensajesCola.find((m) => m.destinatario === ANALISTA.correo)).toMatchObject({
      plantilla: 'aviso_interno',
      asunto: 'Nueva postulación recibida',
    });
  });

  it('respeta el correo de avisos configurado y el silencio de la campanita', async () => {
    const repos = reposEnMemoria();
    const app = await appConM365(repos);

    await request(app)
      .put('/api/avisos/preferencias')
      .set(como(ANALISTA))
      .send({ campanita: false, correo: true, correoDestino: 'bandeja@demo.cl' });
    await request(app).post('/api/public/postulaciones').send(nueva);

    expect(repos.avisosDatos.filter((a) => a.usuarioId === ANALISTA.id)).toHaveLength(0);
    expect(repos.mensajesCola.find((m) => m.destinatario === 'bandeja@demo.cl')).toMatchObject({
      plantilla: 'aviso_interno',
    });
  });
});
