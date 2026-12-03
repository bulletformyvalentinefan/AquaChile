import { describe, expect, it, vi } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoPostulaciones } from './postulaciones.repository.js';

describe('repo de postulaciones', () => {
  it('califica estado y orden con el alias p en el join a requisiciones', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', { limit: 50, offset: 0 });

    const sql = consultar.mock.calls[0][0] as string;
    expect(sql).toContain('where p.estado = $1');
    expect(sql).toContain('order by p.creado_en desc, p.id desc');
    expect(sql).not.toContain('where estado =');
    expect(sql).not.toContain('order by creado_en');
  });

  it('también califica el orden cuando no hay filtro de estado', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar(undefined, { limit: 50, offset: 0 });

    expect(consultar.mock.calls[0][0]).toContain('order by p.creado_en desc, p.id desc');
  });

  it('busca por nombre o correo sin distinguir tildes', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar(undefined, { limit: 10, offset: 0, q: 'Andrés Carrasco' });

    const sql = consultar.mock.calls[0][0] as string;
    const params = consultar.mock.calls[0][1] as unknown[];
    expect(sql).toContain('extensions.unaccent(p.nombre) ilike');
    expect(sql).toContain('extensions.unaccent(p.correo) ilike');
    expect(sql).toContain('extensions.similarity');
    expect(params).toContain('%Andrés Carrasco%');
    expect(params).toContain('Andrés Carrasco');
  });

  it('filtra por cargo y palabras clave con unaccent', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', {
      limit: 50,
      offset: 0,
      cargo: 'operario',
      keywords: ['maquinaria', 'turnos'],
      modo: 'todas',
      soloCoincidencias: true,
    });

    const sql = consultar.mock.calls[0][0] as string;
    const params = consultar.mock.calls[0][1] as unknown[];
    expect(sql).toContain('extensions.unaccent(p.cargo) ilike');
    expect(sql).toContain("extensions.unaccent(coalesce(p.cv_texto, '')) ilike");
    expect(sql).toContain(' and ');
    expect(params).toContain('%operario%');
    expect(params).toContain('%maquinaria%');
    expect(params).toContain('%turnos%');
  });

  it('filtra por familia exacta', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', { limit: 50, offset: 0, familia: 'Subgerente' });

    const sql = consultar.mock.calls[0][0] as string;
    const params = consultar.mock.calls[0][1] as unknown[];
    expect(sql).toContain('p.familia = ');
    expect(params).toContain('Subgerente');
  });

  it('filtra por fecha de recepción en horario de Chile', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar(undefined, { limit: 50, offset: 0, desde: '2026-11-30', hasta: '2026-11-30' });

    const sql = consultar.mock.calls[0][0] as string;
    const params = consultar.mock.calls[0][1] as unknown[];
    expect(sql).toContain("(p.creado_en at time zone 'America/Santiago')::date >=");
    expect(sql).toContain("(p.creado_en at time zone 'America/Santiago')::date <=");
    expect(params).toEqual(expect.arrayContaining(['2026-11-30']));
  });

  it('solo muestra responsable en postulaciones aceptadas', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', { limit: 50, offset: 0 });

    expect(consultar.mock.calls[0][0]).toContain("case when p.estado = 'Aceptada' then resp.responsable_nombre else null end as \"responsableNombre\"");
  });

  it('expone el candidato existente para abrir su ficha', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', { limit: 50, offset: 0 });

    expect(consultar.mock.calls[0][0]).toContain('resp.candidato_id as "candidatoId"');
  });

  it('excluye las palabras clave cuando el modo es excluir', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar(undefined, {
      limit: 50,
      offset: 0,
      keywords: ['turnos'],
      modo: 'excluir',
      soloCoincidencias: true,
    });

    expect(consultar.mock.calls[0][0]).toContain('not (');
  });

  it('marca posibles duplicados por correo y cargo normalizado solo en pendientes', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.listar('Pendiente', { limit: 50, offset: 0 });

    const sql = consultar.mock.calls[0][0] as string;
    expect(sql).toContain('as "posibleDuplicado"');
    expect(sql).toContain("p.estado = 'Pendiente'");
    expect(sql).toContain("d.estado = 'Pendiente'");
    expect(sql).toContain("s.estado in ('Pendiente', 'En proceso')");
    expect(sql).toContain("translate(trim(d.cargo), 'áéíóúüÁÉÍÓÚÜñÑ', 'aeiouuAEIOUUnn')");
    expect(sql).not.toContain("d.estado = 'Rechazada'");
  });

  it('sin vacante deduplica por correo y cargo normalizado', async () => {
    const consultar = vi.fn(async () => [{ existe: false }]);
    const repo = crearRepoPostulaciones(consultar as unknown as Consultar);

    await repo.existe('camila@correo.test', null, 'Operador/a de planta');

    const [sql, params] = consultar.mock.calls[0];
    expect(sql).toContain("translate(trim(cargo), 'áéíóúüÁÉÍÓÚÜñÑ', 'aeiouuAEIOUUnn')");
    expect(sql).not.toContain('requisicion_id');
    expect(params).toEqual(['camila@correo.test', 'Operador/a de planta']);
  });
});
