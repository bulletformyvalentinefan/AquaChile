import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, reposEnMemoria } from '../../test/fakes.js';

describe('POST /api/auth/login', () => {
  it('devuelve el usuario ficticio y su rol', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: ADMIN.correo });
    expect(r.status).toBe(200);
    expect(r.body).toEqual(ADMIN);
  });

  it('ignora mayúsculas y espacios del correo', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: '  ANALISTA@DEMO.CL ' });
    expect(r.status).toBe(200);
    expect(r.body).toEqual(ANALISTA);
  });

  it('responde 401 si el correo no está registrado', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: 'nadie@demo.cl' });
    expect(r.status).toBe(401);
    expect(r.body.error).toMatch(/No existe/);
  });

  it('responde 400 si el correo es inválido', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/auth/login').send({ correo: 'no-es-correo' });
    expect(r.status).toBe(400);
    expect(r.body.campos.correo).toBeDefined();
  });
});
