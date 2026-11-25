import { expect, it, vi } from 'vitest';
import { CANDIDATO, reposEnMemoria } from '../../test/fakes.js';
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

it('guarda tags y permite filtrar el banco de talentos', async () => {
  const repos = reposEnMemoria();
  const servicio = crearServicioCandidatos(repos.candidatos);
  const creado = await servicio.crear({ ...CANDIDATO, correo: 'talento@correo.test', tags: ['soldadura', 'turnos'] });
  expect(creado.tags).toEqual(['soldadura', 'turnos']);
  expect((await servicio.listar({ tag: 'soldadura' })).map((c) => c.id)).toEqual([creado.id]);
  expect(await servicio.listar({ tag: 'inexistente' })).toEqual([]);
});
