import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { reposEnMemoria } from './test/fakes.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('permite las cabeceras de subida de documentos en CORS', async () => {
  vi.resetModules();
  vi.stubEnv('CORS_ORIGIN', 'http://localhost:5173');
  const { crearApp } = await import('./app.js');

  const r = await request(crearApp(reposEnMemoria()))
    .options('/api/solicitudes/20000000-0000-4000-8000-000000000001/documentos/cv')
    .set('Origin', 'http://localhost:5173')
    .set('Access-Control-Request-Method', 'PUT')
    .set('Access-Control-Request-Headers', 'content-type,x-usuario-id,x-nombre-archivo,x-mime');

  expect(r.status).toBe(204);
  expect(String(r.headers['access-control-allow-headers']).toLowerCase()).toContain('x-nombre-archivo');
});
