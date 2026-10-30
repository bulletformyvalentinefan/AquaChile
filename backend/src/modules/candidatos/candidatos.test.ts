import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, EVALUADORA, JEFATURA, como, reposEnMemoria } from '../../test/fakes.js';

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

    const todos = await request(app).get('/api/candidatos').set(como());
    expect(todos.status).toBe(200);
    expect(todos.body).toHaveLength(1);

    expect((await request(app).get('/api/candidatos?q=PEDRO').set(como())).body).toHaveLength(1);
    expect((await request(app).get('/api/candidatos?q=correo.test').set(como())).body).toHaveLength(1);
    expect((await request(app).get('/api/candidatos?q=inexistente').set(como())).body).toEqual([]);
  });

  it('GET /:id devuelve el detalle y 404 si no existe o el id es inválido', async () => {
    const app = crearApp(reposEnMemoria());
    const ok = await request(app).get(`/api/candidatos/${CANDIDATO.id}`).set(como());
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ id: CANDIDATO.id, nombre: CANDIDATO.nombre });
    expect((await request(app).get('/api/candidatos/10000000-0000-4000-8000-000000000999').set(como())).status).toBe(404);
    expect((await request(app).get('/api/candidatos/abc').set(como())).status).toBe(404);
  });

  it('POST crea el candidato y normaliza el correo', async () => {
    const r = await request(crearApp(reposEnMemoria()))
      .post('/api/candidatos')
      .set(como())
      .send({ ...nuevo, correo: ' MARIA@Correo.TEST ' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ ...nuevo, correo: 'maria@correo.test' });
    expect(r.body.id).toBeTruthy();
  });

  it('POST devuelve los campos inválidos', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/candidatos').set(como()).send({ nombre: 'Pe', telefono: '123' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.campos).sort()).toEqual(['cargo', 'correo', 'familia', 'nombre', 'telefono']);
  });

  it('POST responde 409 si el correo ya existe', async () => {
    const r = await request(crearApp(reposEnMemoria())).post('/api/candidatos').set(como()).send({ ...nuevo, correo: CANDIDATO.correo });
    expect(r.status).toBe(409);
    expect(r.body.campos.correo).toMatch(/Ya existe/);
  });

  it('PUT edita un candidato existente', async () => {
    const r = await request(crearApp(reposEnMemoria()))
      .put(`/api/candidatos/${CANDIDATO.id}`)
      .set(como())
      .send({ telefono: '+56 9 3333 3333', cargo: 'Supervisor' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: CANDIDATO.id, telefono: '+56 9 3333 3333', cargo: 'Supervisor' });
  });

  it('PUT responde 404, 400 y 409 según corresponda', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).put('/api/candidatos/abc').set(como()).send({ cargo: 'Supervisor' })).status).toBe(404);
    expect((await request(app).put(`/api/candidatos/${CANDIDATO.id}`).set(como()).send({})).status).toBe(400);
    await request(app).post('/api/candidatos').set(como()).send(nuevo);
    const duplicado = await request(app).put(`/api/candidatos/${CANDIDATO.id}`).set(como()).send({ correo: nuevo.correo });
    expect(duplicado.status).toBe(409);
  });

  it('responde 401 sin sesión válida', async () => {
    const app = crearApp(reposEnMemoria());
    expect((await request(app).get('/api/candidatos')).status).toBe(401);
    expect((await request(app).post('/api/candidatos').send(nuevo)).status).toBe(401);
    expect((await request(app).get('/api/candidatos').set('x-usuario-id', 'abc')).status).toBe(401);
    expect((await request(app).get('/api/candidatos').set('x-usuario-id', '00000000-0000-4000-8000-000000000999')).status).toBe(401);
  });

  it('solo admin y analista pueden crear o editar', async () => {
    const app = crearApp(reposEnMemoria());

    const evaluador = await request(app).post('/api/candidatos').set(como(EVALUADORA)).send(nuevo);
    expect(evaluador.status).toBe(403);
    expect(evaluador.body.error).toMatch(/permisos/);

    expect((await request(app).post('/api/candidatos').set(como(JEFATURA)).send(nuevo)).status).toBe(403);
    expect((await request(app).put(`/api/candidatos/${CANDIDATO.id}`).set(como(EVALUADORA)).send({ cargo: 'Supervisor' })).status).toBe(403);

    expect((await request(app).post('/api/candidatos').set(como(ANALISTA)).send(nuevo)).status).toBe(201);
    expect((await request(app).post('/api/candidatos').set(como(ADMIN)).send({ ...nuevo, correo: 'admin.crea@correo.test' })).status).toBe(201);
  });
});
