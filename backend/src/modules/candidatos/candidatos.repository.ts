// Acceso a datos de candidatos (RF02, RF03).
import type { Consultar } from '../../db.js';
import type { Candidato } from './candidatos.model.js';

export interface RepoCandidatos {
  listar(): Promise<Candidato[]>;
  obtener(id: string): Promise<Candidato | null>;
  // TODO: crear(datos) e actualizar(id, cambios).
}

const SELECT = `
  select id, nombre, correo, telefono, cargo, familia,
         creado_en as "creadoEn", actualizado_en as "actualizadoEn"
    from candidatos`;

export function crearRepoCandidatos(consultar: Consultar): RepoCandidatos {
  return {
    listar: () => consultar<Candidato>(`${SELECT} order by nombre`),

    async obtener(id) {
      const [fila] = await consultar<Candidato>(`${SELECT} where id = $1`, [id]);
      return fila ?? null;
    },
  };
}
