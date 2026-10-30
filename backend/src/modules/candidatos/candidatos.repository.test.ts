import { describe, expect, it } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoCandidatos } from './candidatos.repository.js';

const fila = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

// Captura el SQL y los parámetros en vez de ir a la base.
function espia(respuestas: unknown[][] = []) {
  const llamadas: { sql: string; params: unknown[] }[] = [];
  const consultar = (async (sql: string, params: unknown[] = []) => {
    llamadas.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return respuestas.shift() ?? [];
  }) as Consultar;
  return { consultar, llamadas };
}

describe('repositorio de candidatos (SQL)', () => {
  it('busca por nombre o correo con un parámetro', async () => {
    const { consultar, llamadas } = espia();
    await crearRepoCandidatos(consultar).listar({ q: "O'Brien" });
    expect(llamadas[0].sql).toContain('where (nombre ilike $1 or correo ilike $1) order by nombre');
    expect(llamadas[0].params).toEqual(["%O'Brien%"]);
  });

  it('sin búsqueda no agrega where', async () => {
    const { consultar, llamadas } = espia();
    await crearRepoCandidatos(consultar).listar();
    expect(llamadas[0].sql).not.toContain('where');
    expect(llamadas[0].params).toEqual([]);
  });

  it('crea con parámetros y devuelve la fila completa', async () => {
    const { consultar, llamadas } = espia([[{ id: fila.id }], [fila]]);
    const creado = await crearRepoCandidatos(consultar).crear({
      nombre: fila.nombre,
      correo: fila.correo,
      telefono: fila.telefono,
      cargo: fila.cargo,
      familia: fila.familia as 'Operativo',
    });

    expect(llamadas[0].sql).toBe(
      'insert into candidatos (nombre, correo, telefono, cargo, familia) values ($1, $2, $3, $4, $5) returning id',
    );
    expect(llamadas[0].params).toEqual([fila.nombre, fila.correo, fila.telefono, fila.cargo, fila.familia]);
    expect(creado).toEqual(fila);
  });

  it('actualiza solo las columnas permitidas y la fecha de actualización', async () => {
    const { consultar, llamadas } = espia([[{ id: fila.id }], [fila]]);
    await crearRepoCandidatos(consultar).actualizar(fila.id, { telefono: '+56 9 2222 2222', cargo: 'Supervisor' });

    expect(llamadas[0].sql).toBe(
      'update candidatos set telefono = $1, cargo = $2, actualizado_en = now() where id = $3 returning id',
    );
    expect(llamadas[0].params).toEqual(['+56 9 2222 2222', 'Supervisor', fila.id]);
  });

  it('devuelve null si el id no existe al actualizar', async () => {
    const { consultar } = espia([[]]);
    expect(await crearRepoCandidatos(consultar).actualizar(fila.id, { cargo: 'Supervisor' })).toBeNull();
  });
});
