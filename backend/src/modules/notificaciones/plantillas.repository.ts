// Persistencia de overrides de plantillas. El texto base sigue en código.
import type { Consultar } from '../../db.js';
import type { PlantillaMensajeEditada } from './plantillas.model.js';

export interface RepoPlantillas {
  listar(): Promise<PlantillaMensajeEditada[]>;
  obtener(clave: string): Promise<PlantillaMensajeEditada | null>;
  guardar(clave: string, asunto: string, cuerpo: string, actorId: string): Promise<PlantillaMensajeEditada>;
  eliminar(clave: string): Promise<boolean>;
}

const SELECT = `
  select clave, asunto, cuerpo,
         actualizado_en as "actualizadoEn", actualizado_por as "actualizadoPor"
    from public.plantillas_mensaje`;

export function crearRepoPlantillas(consultar: Consultar): RepoPlantillas {
  const repo: RepoPlantillas = {
    listar: () => consultar<PlantillaMensajeEditada>(`${SELECT} order by clave`),

    async obtener(clave) {
      const [fila] = await consultar<PlantillaMensajeEditada>(`${SELECT} where clave = $1`, [clave]);
      return fila ?? null;
    },

    async guardar(clave, asunto, cuerpo, actorId) {
      const [fila] = await consultar<PlantillaMensajeEditada>(
        `insert into public.plantillas_mensaje (clave, asunto, cuerpo, actualizado_por)
         values ($1, $2, $3, $4)
         on conflict (clave) do update
           set asunto = excluded.asunto, cuerpo = excluded.cuerpo,
               actualizado_por = excluded.actualizado_por, actualizado_en = now()
         returning clave, asunto, cuerpo, actualizado_en as "actualizadoEn", actualizado_por as "actualizadoPor"`,
        [clave, asunto, cuerpo, actorId],
      );
      return fila;
    },

    async eliminar(clave) {
      const filas = await consultar<{ clave: string }>(
        'delete from public.plantillas_mensaje where clave = $1 returning clave',
        [clave],
      );
      return filas.length > 0;
    },
  };
  return repo;
}
