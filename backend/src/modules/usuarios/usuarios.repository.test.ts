import { describe, expect, it, vi } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoUsuarios } from './usuarios.repository.js';

describe('repo de usuarios', () => {
  it('busca el correo por la columna indexada sin lower()', async () => {
    const consultar = vi.fn(async () => [{ id: 'u1' }]);
    const repo = crearRepoUsuarios(consultar as unknown as Consultar);

    await repo.obtenerPorCorreo('ana@demo.cl');

    expect(consultar).toHaveBeenCalledWith(expect.stringContaining('where correo = $1'), ['ana@demo.cl']);
    expect(consultar.mock.calls[0][0]).not.toContain('lower(correo)');
  });
});
