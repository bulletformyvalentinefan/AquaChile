// Acceso a datos de candidatos (RF02, RF03).
import type { Consultar } from '../../db.js';
import type { CambiosCandidato, Candidato, FiltrosCandidato, NuevoCandidato } from './candidatos.model.js';

export interface RepoCandidatos {
  listar(filtros?: FiltrosCandidato): Promise<Candidato[]>;
  obtener(id: string): Promise<Candidato | null>;
  obtenerPorCorreo(correo: string): Promise<Candidato | null>;
  crear(datos: NuevoCandidato): Promise<Candidato>;
  actualizar(id: string, cambios: CambiosCandidato): Promise<Candidato | null>;
}

const SELECT = `
  select id, nombre, correo, telefono, cargo, familia, tags,
         creado_en as "creadoEn", actualizado_en as "actualizadoEn"
    from candidatos`;

// Campo del modelo → columna en la tabla (solo los editables).
const COLUMNAS: Record<string, string> = {
  nombre: 'nombre',
  correo: 'correo',
  telefono: 'telefono',
  cargo: 'cargo',
  familia: 'familia',
  tags: 'tags',
};

export function crearRepoCandidatos(consultar: Consultar): RepoCandidatos {
  const repo: RepoCandidatos = {
    async listar(filtros = {}) {
      const params: unknown[] = [];
      const condiciones: string[] = [];
      if (filtros.q) {
        const q = `$${params.push(`%${filtros.q}%`)}`;
        condiciones.push(
          `(extensions.unaccent(nombre) ilike extensions.unaccent(${q}) or extensions.unaccent(correo) ilike extensions.unaccent(${q}))`,
        );
      }
      if (filtros.tag) {
        condiciones.push(`$${params.push(filtros.tag.toLowerCase())} = any(tags)`);
      }
      const where = condiciones.length ? ` where ${condiciones.join(' and ')}` : '';
      const limit = `$${params.push(filtros.limit ?? 200)}`;
      const offset = `$${params.push(filtros.offset ?? 0)}`;
      return consultar<Candidato>(`${SELECT}${where} order by creado_en desc, id desc limit ${limit} offset ${offset}`, params);
    },

    async obtener(id) {
      const [fila] = await consultar<Candidato>(`${SELECT} where id = $1`, [id]);
      return fila ?? null;
    },

    async obtenerPorCorreo(correo) {
      const [fila] = await consultar<Candidato>(`${SELECT} where correo = $1`, [correo]);
      return fila ?? null;
    },

    async crear(d) {
      const [{ id }] = await consultar<{ id: string }>(
        `insert into candidatos (nombre, correo, telefono, cargo, familia, tags)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [d.nombre, d.correo, d.telefono, d.cargo, d.familia, d.tags ?? []],
      );
      return (await repo.obtener(id))!;
    },

    async actualizar(id, cambios) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const sets = Object.entries(cambios)
        .filter(([campo, valor]) => valor !== undefined && COLUMNAS[campo])
        .map(([campo, valor]) => `${COLUMNAS[campo]} = ${p(valor)}`);
      const filas = await consultar<{ id: string }>(
        `update candidatos set ${[...sets, 'actualizado_en = now()'].join(', ')} where id = ${p(id)} returning id`,
        params,
      );
      return filas.length ? repo.obtener(id) : null;
    },
  };
  return repo;
}
