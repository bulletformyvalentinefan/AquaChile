import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from './app.js';
import { openapi } from './openapi.js';
import { reposEnMemoria } from './test/fakes.js';

function operaciones() {
  return Object.values(openapi.paths).flatMap((ruta) => Object.values(ruta as Record<string, { operationId?: string; responses?: object }>));
}

describe('documentación OpenAPI', () => {
  it('expone la especificación con las rutas principales', async () => {
    const r = await request(crearApp(reposEnMemoria())).get('/api/openapi.json');
    expect(r.status).toBe(200);
    expect(r.body.openapi).toBe('3.0.3');
    expect(r.body.info.title).toContain('AquaChile');
    expect(Object.keys(r.body.paths)).toEqual(expect.arrayContaining([
      '/api/auth/login',
      '/api/public/empleos',
      '/api/public/postulaciones',
      '/api/solicitudes',
      '/api/documentos/{id}/download',
      '/api/m365/estado',
    ]));
    expect(r.body.components.securitySchemes.sessionHeader.name).toBe('x-usuario-id');
    expect(r.body.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
  });

  it('documenta respuestas, ejemplos y operationId únicos', () => {
    const ops = operaciones();
    expect(ops.length).toBeGreaterThan(25);
    const ids = ops.map((op) => op.operationId);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ops.every((op) => op.responses && Object.keys(op.responses).length > 0)).toBe(true);
  });

  it('sirve Swagger UI y sus assets sin sesión', async () => {
    const app = crearApp(reposEnMemoria());
    const ui = await request(app).get('/api/docs');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
    expect(ui.text).toContain('/api/docs/init.js');

    const init = await request(app).get('/api/docs/init.js');
    expect(init.status).toBe(200);
    expect(init.text).toContain('/api/openapi.json');

    const css = await request(app).get('/api/docs/assets/swagger-ui.css');
    expect(css.status).toBe(200);
  });
});
