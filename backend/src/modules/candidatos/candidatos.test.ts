import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { CANDIDATO, reposEnMemoria } from '../../test/fakes.js';

const nuevo = {
  nombre: 'María Ejemplo',
  correo: 'maria.ejemplo@correo.test',
  telefono: '+56 9 2222 2222',
  cargo: 'Ingeniera de procesos',
  familia: 'Profesional B C',
};

describe('API /api/candidatos', () => {
  it('lista los candidatos y busca por nombre o correo', async () => {
    const app = crearApp(reposEnMemoria());

    const todos = await request(app).get('/api/candidatos');
    expect(todos.status).toBe(200);
    expect(todos.body).toHaveLength(1);

    expect((await request(app).get('/api/candidatos?q=PEDRO')).body).toHaveLength(1);
    expect((await request(app).get('/api/candidatos?q=correo.test')).body).toHaveLength(1);
    expect((await request(app).get('/api/candidatos?q=inexistente')).body).toEqual([]);
  });

  it('GET /:id devuelve el detalle y 404 si no existe o el id es inválido', async () => {
    const app = crearApp(reposEnMemoria());
    const ok = await request(app).get(`/api/candidatos/${CANDIDATO.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ id: CANDIDATO.id, nombre: CANDIDATO.nombre });
    expect((await request(app).get('/api/candidatos/10000000-0000-4000-8000-000000000999')).status).toBe(404);
    expect((await request(app).get('/api/candidatos/abc')).status).toBe(404);
  });

  it('POST crea el candidato y normaliza el correo', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/candidatos').send({ ...nuevo, correo: ' MARIA@Correo.TEST ' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ ...nuevo, correo: 'maria@correo.test' });
    expect(r.body.id).toBeTruthy();
  });

  it('POST devuelve los campos inválidos', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/candidatos').send({ nombre: 'Pe', telefono: '123' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.campos).sort()).toEqual(['cargo', 'correo', 'familia', 'nombre', 'telefono']);
  });

  it('POST responde 409 si el correo ya existe', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/candidatos').send({ ...nuevo, correo: CANDIDATO.correo });
    expect(r.status).toBe(409);
    expect(r.body.campos.correo).toMatch(/Ya existe/);
  });

  it('PUT edita un candidato existente', async () => {
    const r = await request(crearApp(reposEnMemoria())).put(`/api/candidatos/${CANDIDATO.id}`).send({ telefono: '+56 9 3333 3333', cargo: 'Supervisor' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: CANDIDATO.id, telefono: '+56 9 3333 3333', cargo: 'Supervisor' });
  });

  it('PUT responde 404, 400 y 409 según corresponda', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).put('/api/candidatos/abc').send({ cargo: 'Supervisor' })).status).toBe(404);
    expect((await request(app).put(`/api/candidatos/${CANDIDATO.id}`).send({})).status).toBe(400);
    await request(app).post('/api/candidatos').send(nuevo);
    const duplicado = await request(app).put(`/api/candidatos/${CANDIDATO.id}`).send({ correo: nuevo.correo });
    expect(duplicado.status).toBe(409);
  });
});
