import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  // Activar los limitadores reales; en NODE_ENV=test normalmente se omiten.
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('TRUST_PROXY', '');
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

async function appCon(nombre: 'limitadorPublico' | 'limitadorAsistentePublicoMinuto' | 'limitadorAsistentePublicoDia', proxy = '') {
  vi.stubEnv('TRUST_PROXY', proxy);
  const { config } = await import('../config.js');
  const limitadores = await import('./limitadores.js');
  const app = express();
  app.set('trust proxy', config.trustProxy.length ? config.trustProxy : false);
  app.use(limitadores[nombre]);
  app.get('/', (req, res) => res.json({ ip: req.ip }));
  return app;
}

it.each([
  ['limitadorPublico', 30],
  ['limitadorAsistentePublicoMinuto', 10],
  ['limitadorAsistentePublicoDia', 40],
] as const)('%s no se evade rotando cabeceras en acceso directo', async (nombre, maximo) => {
  const app = await appCon(nombre);
  for (let i = 0; i <= maximo; i++) {
    const r = await request(app).get('/').set('CF-Connecting-IP', `198.51.100.${i + 1}`).set('X-Forwarded-For', `203.0.113.${i + 1}`);
    expect(r.status).toBe(i < maximo ? 200 : 429);
  }
});

it('separa clientes detrás de un proxy autorizado e ignora CF-Connecting-IP', async () => {
  const app = await appCon('limitadorAsistentePublicoMinuto', '127.0.0.1/32,::1/128');
  for (let i = 0; i < 10; i++) {
    expect((await request(app).get('/').set('X-Forwarded-For', '198.51.100.10').set('CF-Connecting-IP', `203.0.113.${i + 1}`)).status).toBe(200);
  }
  expect((await request(app).get('/').set('X-Forwarded-For', '198.51.100.10').set('CF-Connecting-IP', '203.0.113.99')).status).toBe(429);
  const otro = await request(app).get('/').set('X-Forwarded-For', '198.51.100.11');
  expect(otro.status).toBe(200);
  expect(otro.body.ip).toBe('198.51.100.11');
});

it('detiene la cadena en el primer salto no confiable', async () => {
  const app = await appCon('limitadorPublico', '127.0.0.1/32,::1/128');
  const r = await request(app).get('/').set('X-Forwarded-For', '203.0.113.99, 198.51.100.10');
  expect(r.body.ip).toBe('198.51.100.10');
});

it('agrupa direcciones IPv6 de la misma subred', async () => {
  const app = await appCon('limitadorAsistentePublicoMinuto', '127.0.0.1/32,::1/128');
  for (let i = 0; i <= 10; i++) {
    const r = await request(app).get('/').set('X-Forwarded-For', `2001:db8::${i + 1}`);
    expect(r.status).toBe(i < 10 ? 200 : 429);
  }
});
