import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../app.js';
import { ADMIN, ANALISTA, EVALUADORA, JEFATURA, como, reposEnMemoria } from '../test/fakes.js';

const nuevo = {
  nombre: 'María Ejemplo',
  correo: 'maria.ejemplo@correo.test',
  telefono: '+56 9 2222 2222',
  cargo: 'Ingeniera de procesos',
  familia: 'Profesional B C',
};

describe('middleware de sesión', () => {
  it('deja públicas la salud y el login', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/salud')).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ correo: ADMIN.correo })).status).toBe(200);
  });

  it('responde 401 sin header, con uuid inválido o usuario inexistente', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/candidatos')).status).toBe(401);
    expect((await request(app).get('/api/candidatos').set('x-usuario-id', 'no-es-uuid')).status).toBe(401);
    expect((await request(app).get('/api/candidatos').set('x-usuario-id', '00000000-0000-4000-8000-000000000999')).status).toBe(401);
  });

  it('permite leer a cualquier rol autenticado', async () => {
    const app = crearApp(reposEnMemoria());
    for (const usuario of [ADMIN, ANALISTA, EVALUADORA, JEFATURA]) {
      expect((await request(app).get('/api/candidatos').set(como(usuario))).status).toBe(200);
    }
  });

  it('responde 403 cuando el rol no corresponde', async () => {
    const app = crearApp(reposEnMemoria());
    const r = await request(app).post('/api/candidatos').set(como(EVALUADORA)).send(nuevo);
    expect(r.status).toBe(403);
    expect(r.body.error).toMatch(/permisos/);
  });

  it('permite escribir a admin y analista', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).post('/api/candidatos').set(como(ANALISTA)).send(nuevo)).status).toBe(201);
    expect((await request(app).post('/api/candidatos').set(como(ADMIN)).send({ ...nuevo, correo: 'otro@correo.test' })).status).toBe(201);
  });
});
