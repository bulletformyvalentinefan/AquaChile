import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from './app.js';
import { crearRepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { crearRepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { como, reposEnMemoria } from './test/fakes.js';

describe.each(['candidatos', 'solicitudes'])('paginación de %s', (recurso) => {
  it.each(['limit=0', 'limit=201', 'limit=1.5', 'offset=-1', 'offset=abc'])('rechaza %s', async (query) => {
    const r = await request(crearApp(reposEnMemoria())).get(`/api/${recurso}?${query}`).set(como());
    expect(r.status).toBe(400);
  });

  it('envía límites y búsqueda parametrizados a SQL', async () => {
    const consultar = vi.fn().mockResolvedValue([]);
    const repo = recurso === 'candidatos' ? crearRepoCandidatos(consultar) : crearRepoSolicitudes(consultar);
    await repo.listar({ q: 'operador', limit: 5, offset: 10 });
    expect(consultar).toHaveBeenCalledWith(expect.stringMatching(/limit \$2 offset \$3/), ['%operador%', 5, 10]);
    await repo.listar({});
    expect(consultar).toHaveBeenLastCalledWith(expect.stringMatching(/order by .*id.*limit \$1 offset \$2/s), [200, 0]);
  });
});
