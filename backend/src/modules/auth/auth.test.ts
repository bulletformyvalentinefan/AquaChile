import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, CLAVE_DEMO, como, reposEnMemoria } from '../../test/fakes.js';

describe('Login con bloqueo por intentos', () => {
  it('inicia sesión con la clave correcta', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: 'analista@demo.cl', clave: CLAVE_DEMO });
    expect(r.status).toBe(200);
    expect(r.body.rol).toBe('analista');
  });

  it('bloquea la cuenta al tercer intento fallido y un admin la desbloquea', async () => {
    const app = crearApp(reposEnMemoria());
    const mal = () => request(app).post('/api/auth/login').send({ correo: 'analista@demo.cl', clave: 'mala' });
    expect((await mal()).status).toBe(401);
    expect((await mal()).status).toBe(401);
    expect((await mal()).status).toBe(423);
    const ok = await request(app).post('/api/auth/login').send({ correo: 'analista@demo.cl', clave: CLAVE_DEMO });
    expect(ok.status).toBe(423);

    const analista = ok.status && (await request(app).get('/api/usuarios').set(como(ADMIN))).body.find((u: { correo: string }) => u.correo === 'analista@demo.cl');
    expect((await request(app).post(`/api/usuarios/${analista.id}/desbloquear`).set(como(ADMIN))).status).toBe(204);
    expect((await request(app).post('/api/auth/login').send({ correo: 'analista@demo.cl', clave: CLAVE_DEMO })).status).toBe(200);
  });

  it('no revela si el correo existe', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: 'nadie@demo.cl', clave: 'x' });
    expect(r.status).toBe(401);
  });

  it('exige la clave', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: 'analista@demo.cl' });
    expect(r.status).toBe(400);
  });
});
