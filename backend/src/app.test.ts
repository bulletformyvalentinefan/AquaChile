import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp, rutaParaLog } from './app.js';
import { reposEnMemoria } from './test/fakes.js';

describe('salud y errores globales', () => {
  it('responde el liveness sin sesión', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/salud');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, servicio: 'aquachile-api' });
  });

  it('responde readiness ok cuando la base está disponible', async () => {
    const r = await request(crearApp(reposEnMemoria(), { verificarBase: async () => true })).get('/api/salud/ready');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, base: 'ok' });
  });

  it('responde 503 en readiness si la base no responde', async () => {
    const r = await request(crearApp(reposEnMemoria(), { verificarBase: async () => false })).get('/api/salud/ready');
    expect(r.status).toBe(503);
    expect(r.body.ok).toBe(false);
  });

  it('devuelve JSON en rutas inexistentes', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/no-existe');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'Ruta no encontrada' });
  });

  it('rechaza cuerpos JSON inválidos con 400', async () => {
    const r = await request(crearApp(reposEnMemoria()))
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ no es json');
    expect(r.status).toBe(400);
  });

  it('oculta el token del portal en el log de acceso', () => {
    expect(rutaParaLog('/api/public/mi-postulacion/secreto')).toBe('/api/public/mi-postulacion/:token');
    expect(rutaParaLog('/api/solicitudes')).toBe('/api/solicitudes');
  });
});
