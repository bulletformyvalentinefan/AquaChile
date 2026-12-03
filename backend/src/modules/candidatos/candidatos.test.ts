import { expect, it, vi } from 'vitest';
import request from 'supertest';
import { crearApp } from '../../app.js';
import { ADMIN, ANALISTA, CANDIDATO, como, reposEnMemoria } from '../../test/fakes.js';
import { crearServicioCandidatos } from './candidatos.service.js';

it('traduce correo duplicado a 409 al crear y editar', async () => {
  const repos = reposEnMemoria();
  const servicio = crearServicioCandidatos(repos.candidatos);
  await expect(servicio.crear(CANDIDATO)).rejects.toMatchObject({ status: 409, campos: { correo: expect.any(String) } });
  const otro = await servicio.crear({ ...CANDIDATO, correo: 'otro@correo.test' });
  await expect(servicio.actualizar(otro.id, { correo: CANDIDATO.correo })).rejects.toMatchObject({ status: 409 });
  expect((await servicio.obtener(otro.id)).correo).toBe('otro@correo.test');
});

it('conserva errores inesperados y devuelve 404 al editar inexistentes', async () => {
  const repos = reposEnMemoria();
  const servicio = crearServicioCandidatos(repos.candidatos);
  await expect(servicio.actualizar('inexistente', { cargo: 'Operador' })).rejects.toMatchObject({ status: 404 });
  const error = new Error('Base no disponible');
  vi.spyOn(repos.candidatos, 'crear').mockRejectedValue(error);
  await expect(servicio.crear(CANDIDATO)).rejects.toBe(error);
});

it('solo el admin elimina al candidato y sus procesos', async () => {
  const repos = reposEnMemoria();
  const app = crearApp(repos);
  const id = repos.candidatosDatos[0].id;

  expect((await request(app).delete(`/api/candidatos/${id}`).set(como(ANALISTA))).status).toBe(403);
  expect((await request(app).delete(`/api/candidatos/${id}`).set(como(ADMIN))).status).toBe(204);
  expect(repos.candidatosDatos).toHaveLength(0);

  expect((await request(app).delete(`/api/candidatos/${id}`).set(como(ADMIN))).status).toBe(404);
});
