import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { reposEnMemoria } from '../../test/fakes.js';
import { hashPassword } from './password.js';

describe('login', () => {
  it('devuelve usuario y token con la contraseña correcta', async () => {
    const repos = reposEnMemoria();
    const usuario = repos.usuariosDatos[0];
    const passwordHash = await hashPassword('demo1234');
    repos.usuarios.obtenerCredencialesPorCorreo = async (correo) =>
      correo === usuario.correo ? { ...usuario, passwordHash } : null;

    const r = await request(crearApp(repos))
      .post('/api/auth/login')
      .send({ correo: usuario.correo, password: 'demo1234' });

    expect(r.status).toBe(200);
    expect(r.body.usuario).toMatchObject({ id: usuario.id, correo: usuario.correo, rol: usuario.rol });
    expect(typeof r.body.token).toBe('string');
    expect(r.body.usuario.passwordHash).toBeUndefined();
    expect(r.headers['cache-control']).toContain('no-store');
  });

  it('rechaza una contraseña incorrecta sin revelar si el correo existe', async () => {
    const repos = reposEnMemoria();
    const usuario = repos.usuariosDatos[0];
    repos.usuarios.obtenerCredencialesPorCorreo = async (correo) =>
      correo === usuario.correo ? { ...usuario, passwordHash: await hashPassword('demo1234') } : null;

    const r = await request(crearApp(repos))
      .post('/api/auth/login')
      .send({ correo: usuario.correo, password: 'incorrecta' });

    expect(r.status).toBe(401);
    expect(r.body.error).toBe('Correo o contraseña incorrectos');
  });

  it('rechaza un correo inexistente sin revelarlo', async () => {
    const repos = reposEnMemoria();
    repos.usuarios.obtenerCredencialesPorCorreo = async () => null;

    const r = await request(crearApp(repos))
      .post('/api/auth/login')
      .send({ correo: 'nadie@demo.cl', password: 'loquesea' });

    expect(r.status).toBe(401);
    expect(r.body.error).toBe('Correo o contraseña incorrectos');
  });
});
