import { describe, expect, it, vi } from 'vitest';
import type { Candidato } from './candidatos.model.js';
import type { RepoCandidatos } from './candidatos.repository.js';
import { crearServicioCandidatos } from './candidatos.service.js';

const CANDIDATO: Candidato = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

const NUEVO = {
  nombre: CANDIDATO.nombre,
  correo: CANDIDATO.correo,
  telefono: CANDIDATO.telefono,
  cargo: CANDIDATO.cargo,
  familia: 'Operativo' as const,
};

function repo(overrides: Partial<RepoCandidatos> = {}): RepoCandidatos {
  return {
    listar: vi.fn(async () => [CANDIDATO]),
    obtener: vi.fn(async () => CANDIDATO),
    crear: vi.fn(async () => CANDIDATO),
    actualizar: vi.fn(async () => CANDIDATO),
    ...overrides,
  };
}

function errorDuplicado() {
  return Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
}

describe('servicio de candidatos', () => {
  it('lista con los filtros recibidos', async () => {
    const r = repo();
    const servicio = crearServicioCandidatos(r);
    await servicio.listar({ q: 'pedro' });
    expect(r.listar).toHaveBeenCalledWith({ q: 'pedro' });
  });

  it('responde 404 si el candidato no existe', async () => {
    const servicio = crearServicioCandidatos(repo({ obtener: vi.fn(async () => null) }));
    await expect(servicio.obtener(CANDIDATO.id)).rejects.toMatchObject({ status: 404, message: 'Candidato no encontrado' });
  });

  it('crea un candidato válido', async () => {
    const r = repo();
    expect(await crearServicioCandidatos(r).crear(NUEVO)).toEqual(CANDIDATO);
    expect(r.crear).toHaveBeenCalledWith(NUEVO);
  });

  it('convierte el error 23505 en un 409 de correo duplicado', async () => {
    const servicio = crearServicioCandidatos(repo({ crear: vi.fn(async () => { throw errorDuplicado(); }) }));
    await expect(servicio.crear(NUEVO)).rejects.toMatchObject({
      status: 409,
      message: 'Ya existe un candidato con ese correo',
      campos: { correo: 'Ya existe un candidato con ese correo' },
    });
  });

  it('no oculta otros errores del repositorio', async () => {
    const error = new Error('sin conexión');
    const servicio = crearServicioCandidatos(repo({ crear: vi.fn(async () => { throw error; }) }));
    await expect(servicio.crear(NUEVO)).rejects.toBe(error);
  });

  it('actualiza un candidato existente', async () => {
    const r = repo();
    expect(await crearServicioCandidatos(r).actualizar(CANDIDATO.id, { cargo: 'Supervisor' })).toEqual(CANDIDATO);
    expect(r.actualizar).toHaveBeenCalledWith(CANDIDATO.id, { cargo: 'Supervisor' });
  });

  it('responde 404 al actualizar un candidato inexistente', async () => {
    const servicio = crearServicioCandidatos(repo({ obtener: vi.fn(async () => null) }));
    await expect(servicio.actualizar(CANDIDATO.id, { cargo: 'Supervisor' })).rejects.toMatchObject({ status: 404 });
  });

  it('también detecta el correo duplicado al editar', async () => {
    const servicio = crearServicioCandidatos(repo({ actualizar: vi.fn(async () => { throw errorDuplicado(); }) }));
    await expect(servicio.actualizar(CANDIDATO.id, { correo: 'otro@correo.test' })).rejects.toMatchObject({ status: 409 });
  });

  it('responde 404 si el repositorio no devuelve la fila actualizada', async () => {
    const servicio = crearServicioCandidatos(repo({ actualizar: vi.fn(async () => null) }));
    await expect(servicio.actualizar(CANDIDATO.id, { cargo: 'Supervisor' })).rejects.toMatchObject({ status: 404 });
  });
});
