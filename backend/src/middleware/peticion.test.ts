import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { idPeticion } from './peticion.js';

function appDePrueba() {
  const app = express();
  app.use(idPeticion);
  app.get('/x', (_req, res) => res.json({ id: res.locals.requestId }));
  return app;
}

describe('idPeticion', () => {
  it('genera un id si la petición no lo trae', async () => {
    const r = await request(appDePrueba()).get('/x');
    expect(r.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.body.id).toBe(r.headers['x-request-id']);
  });

  it('reutiliza un x-request-id válido', async () => {
    const r = await request(appDePrueba()).get('/x').set('x-request-id', 'abc12345-ok');
    expect(r.headers['x-request-id']).toBe('abc12345-ok');
    expect(r.body.id).toBe('abc12345-ok');
  });

  it('descarta un x-request-id con formato inválido', async () => {
    const r = await request(appDePrueba()).get('/x').set('x-request-id', 'mal id');
    expect(r.headers['x-request-id']).not.toBe('mal id');
    expect(r.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});
