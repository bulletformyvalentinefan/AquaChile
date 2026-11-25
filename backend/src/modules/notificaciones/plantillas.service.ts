// Servicio de plantillas: mezcla los textos base con los overrides guardados.
import type { RepoPlantillas } from './plantillas.repository.js';
import {
  PLANTILLAS_EDITABLES,
  esPlantillaEditable,
  type PlantillaMensajeVista,
} from './plantillas.model.js';

export function crearServicioPlantillas(repo: RepoPlantillas) {
  return {
    async listar(): Promise<PlantillaMensajeVista[]> {
      const overrides = new Map((await repo.listar()).map((p) => [p.clave, p]));
      return PLANTILLAS_EDITABLES.map((base) => {
        const override = overrides.get(base.clave);
        return {
          clave: base.clave,
          nombre: base.nombre,
          variables: base.variables,
          ejemplo: base.ejemplo,
          asunto: override?.asunto ?? '',
          cuerpo: override?.cuerpo ?? '',
          actualizadoEn: override?.actualizadoEn ?? '',
          actualizadoPor: override?.actualizadoPor ?? null,
          personalizada: Boolean(override),
        };
      });
    },

    async guardar(clave: string, asunto: string, cuerpo: string, actorId: string) {
      if (!esPlantillaEditable(clave)) return null;
      return repo.guardar(clave, asunto, cuerpo, actorId);
    },

    async eliminar(clave: string) {
      return repo.eliminar(clave);
    },
  };
}

export type ServicioPlantillas = ReturnType<typeof crearServicioPlantillas>;
