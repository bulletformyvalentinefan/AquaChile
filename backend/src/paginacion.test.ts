import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { crearApp } from './app.js';
import { crearRepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { crearRepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { como, reposEnMemoria } from './test/fakes.js';

describe.each(['candidatos', 'solicitudes'])('paginación de %s', (recurso) => {
  it('rechaza límites fuera de rango y offsets negativos', async () => {
    const r = await request(crearApp(reposEnMemoria())).get(`/api/${recurso}?limit=201&offset=-1`).set(como());
    expect(r.status).toBe(400);
    expect(r.body.campos).toMatchObject({ limit: expect.any(String), offset: expect.any(String) });
  });

  it('envía límites y búsqueda parametrizados a SQL', async () => {
    const consultar = vi.fn().mockResolvedValue([]);
    const repo = recurso === 'candidatos' ? crearRepoCandidatos(consultar) : crearRepoSolicitudes(consultar);
    await repo.listar({ q: 'operador', limit: 5, offset: 10 });
    expect(consultar).toHaveBeenCalledWith(expect.stringMatching(/limit \$3 offset \$4/), ['%operador%', 'operador', 5, 10]);
    await repo.listar({});
    expect(consultar).toHaveBeenLastCalledWith(expect.stringMatching(/order by .*id.*limit \$1 offset \$2/s), [200, 0]);
  });
});
