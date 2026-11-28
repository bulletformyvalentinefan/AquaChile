import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from '../../app.js';
import { reposEnMemoria } from '../../test/fakes.js';
import type { ServicioSuscripcionesGraph } from './suscripciones.service.js';

function appConSuscripciones() {
  const procesarNotificacion = vi.fn(async () => 0);
  const servicio = { procesarNotificacion } as unknown as ServicioSuscripcionesGraph;
  return { app: crearApp(reposEnMemoria(), { suscripciones: servicio }), procesarNotificacion };
}

describe('webhook Graph', () => {
  it('responde la validación con el token en texto plano', async () => {
    const { app } = appConSuscripciones();
    const r = await request(app).post('/api/webhooks/graph?validationToken=abc123');
    expect(r.status).toBe(200);
    expect(r.text).toBe('abc123');
  });

  it('acepta notificaciones y las entrega al servicio', async () => {
    const { app, procesarNotificacion } = appConSuscripciones();
    const value = [{ subscriptionId: 's1', clientState: 'x', changeType: 'created', resource: 'r' }];
    const r = await request(app).post('/api/webhooks/graph').send({ value });
    expect(r.status).toBe(202);
    expect(procesarNotificacion).toHaveBeenCalledWith(value);
  });

  it('rechaza un cuerpo sin notificaciones', async () => {
    const { app } = appConSuscripciones();
    const r = await request(app).post('/api/webhooks/graph').send({});
    expect(r.status).toBe(400);
  });
});
