import { describe, expect, it, vi } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoCandidatos } from './candidatos.repository.js';

describe('repo de candidatos', () => {
  it('busca el correo por la columna indexada sin lower()', async () => {
    const consultar = vi.fn(async () => [{ id: 'c1' }]);
    const repo = crearRepoCandidatos(consultar as unknown as Consultar);

    await repo.obtenerPorCorreo('ana@correo.test');

    expect(consultar).toHaveBeenCalledWith(expect.stringContaining('where correo = $1'), ['ana@correo.test']);
    expect(consultar.mock.calls[0][0]).not.toContain('lower(correo)');
  });
});
