import { describe, expect, it } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoSolicitudes } from './solicitudes.repository.js';

// Captura el SQL y los parámetros en vez de ir a la base.
function espia(filas: unknown[] = []) {
  const llamadas: { sql: string; params: unknown[] }[] = [];
  const consultar = (async (sql: string, params: unknown[] = []) => {
    llamadas.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return filas;
  }) as Consultar;
  return { consultar, llamadas };
}

describe('repositorio de solicitudes (SQL)', () => {
  it('arma los filtros con parámetros, nunca concatenando valores', async () => {
    const { consultar, llamadas } = espia();
    await crearRepoSolicitudes(consultar).listar({ q: "O'Brien", estado: 'Pendiente', desde: '2026-10-01' });
    const { sql, params } = llamadas[0];
    expect(sql).toContain('where (c.nombre ilike $1 or s.cargo ilike $1) and s.estado = $2 and s.fecha_solicitud >= $3');
    expect(params).toEqual(["%O'Brien%", 'Pendiente', '2026-10-01']);
  });

  it('sin filtros no agrega where', async () => {
    const { consultar, llamadas } = espia();
    await crearRepoSolicitudes(consultar).listar({});
    expect(llamadas[0].sql).not.toContain('where');
  });

  it('actualiza solo las columnas permitidas y la fecha de actualización', async () => {
    const { consultar, llamadas } = espia([{ id: 'x' }]);
    await crearRepoSolicitudes(consultar).actualizar('x', { estado: 'En proceso', observaciones: 'ok' });
    expect(llamadas[0].sql).toBe('update solicitudes set estado = $1, observaciones = $2, actualizado_en = now() where id = $3 returning id');
    expect(llamadas[0].params).toEqual(['En proceso', 'ok', 'x']);
  });
});
