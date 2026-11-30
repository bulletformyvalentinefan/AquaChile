import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { manejarErrores } from '../../errores.js';
import { ANALISTA, EVALUADORA, JEFATURA, como, reposEnMemoria } from '../../test/fakes.js';
import { crearServicioNotificaciones } from './notificaciones.service.js';
import { rutasSoportePublico, rutasWebhookBrevo } from './notificaciones.routes.js';

describe('rutas de notificaciones', () => {
  it('protege el webhook de Brevo con token', async () => {
    const repos = reposEnMemoria();
    const app = express();
    app.use(express.json());
    app.use('/webhook', rutasWebhookBrevo({ repo: repos.mensajes, token: 'secreto' }));

    expect((await request(app).post('/webhook').send({})).status).toBe(401);
    const sinToken = express();
    sinToken.use(express.json());
    sinToken.use('/webhook', rutasWebhookBrevo({ repo: repos.mensajes, token: '' }));
    expect((await request(sinToken).post('/webhook').send({})).status).toBe(503);
    expect((await request(app).post('/webhook?token=otro').send({})).status).toBe(401);
  });

  it('normaliza eventos de Brevo y bloquea rebotes duros', async () => {
    const repos = reposEnMemoria();
    const servicio = crearServicioNotificaciones({ repo: repos.mensajes, proveedor: { enviar: vi.fn(async () => ({})) } });
    await servicio.encolar({
      plantilla: 'postulacion_recibida',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    const mensaje = repos.mensajesCola[0];
    await repos.mensajes.marcarEnviado(mensaje.id, 'msg-1');
    const bloquear = vi.spyOn(repos.mensajes, 'bloquear');

    const app = express();
    app.use(express.json());
    app.use('/webhook', rutasWebhookBrevo({ repo: repos.mensajes, token: 'secreto' }));

    const r = await request(app).post('/webhook?token=secreto').send([
      { event: 'delivered', email: 'ana@correo.test', 'message-id': '<msg-1>' },
      { event: 'hard-bounce', email: 'ana@correo.test', reason: 'buzón inexistente' },
    ]);

    expect(r.status).toBe(202);
    expect(bloquear).toHaveBeenCalledWith('ana@correo.test', expect.stringContaining('hardbounce'));
    expect(mensaje.entregaEstado).toBe('entregado');
  });

  it('recibe soporte público y descarta el honeypot', async () => {
    const repos = reposEnMemoria();
    const encolar = vi.fn(async () => {});
    const servicio = { encolar } as unknown as ReturnType<typeof crearServicioNotificaciones>;
    const app = express();
    app.use(express.json());
    app.use('/soporte', rutasSoportePublico({ servicio, destinatario: 'soporte@demo.cl' }));
    app.use(manejarErrores);

    const valido = await request(app).post('/soporte').send({
      nombre: 'Ana',
      correo: 'ana@correo.test',
      asunto: 'Consulta',
      mensaje: 'Necesito ayuda con mi postulación.',
    });
    expect(valido.status).toBe(202);
    expect(encolar).toHaveBeenCalledTimes(2);

    const honeypot = await request(app).post('/soporte').send({
      nombre: 'Ana',
      correo: 'ana@correo.test',
      asunto: 'Consulta',
      mensaje: 'Necesito ayuda con mi postulación.',
      website: 'spam',
    });
    expect(honeypot.status).toBe(202);
    expect(encolar).toHaveBeenCalledTimes(2);

    const invalido = await request(app).post('/soporte').send({ nombre: 'A' });
    expect(invalido.status).toBe(400);
  });

  it('lista, resume y reenvía mensajes según el rol', async () => {
    const repos = reposEnMemoria();
    const servicio = crearServicioNotificaciones({ repo: repos.mensajes, proveedor: { enviar: vi.fn(async () => ({})) } });
    await servicio.encolar({
      plantilla: 'postulacion_recibida',
      destinatario: 'ana@correo.test',
      datos: { nombre: 'Ana', cargo: 'Operadora' },
    });
    const app = crearApp(repos);

    expect((await request(app).get('/api/notificaciones')).status).toBe(401);
    expect((await request(app).get('/api/notificaciones').set(como(ANALISTA))).status).toBe(200);
    expect((await request(app).get('/api/notificaciones/resumen').set(como(ANALISTA))).status).toBe(200);
    expect((await request(app).get('/api/notificaciones/resumen').set(como(EVALUADORA))).status).toBe(403);
    expect((await request(app).post('/api/notificaciones/no-es-uuid/reenviar').set(como(ANALISTA))).status).toBe(404);
    expect((await request(app).post('/api/notificaciones/no-es-uuid/reenviar').set(como(EVALUADORA))).status).toBe(403);

    const r = await request(app)
      .post(`/api/notificaciones/${repos.mensajesCola[0].id}/reenviar`)
      .set(como(JEFATURA));
    expect(r.status).toBe(403);
  });
});
