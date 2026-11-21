// Registro de eventos de auditoría. No guarda PII innecesaria.
import type { Consultar } from '../../db.js';

export interface EventoAuditoria {
  id: string;
  actorId: string | null;
  actorRol: string | null;
  entidad: string;
  entidadId: string | null;
  accion: string;
  datos: Record<string, unknown>;
  creadoEn: string;
}

export interface NuevoEvento {
  actorId?: string | null;
  actorRol?: string | null;
  entidad: string;
  entidadId?: string | null;
  accion: string;
  datos?: Record<string, unknown>;
}

export interface RepoAuditoria {
  registrar(evento: NuevoEvento): Promise<void>;
  listar(entidad: string, entidadId: string): Promise<EventoAuditoria[]>;
}

const SELECT = `
  select id, actor_id as "actorId", actor_rol as "actorRol",
         entidad, entidad_id as "entidadId", accion, datos, creado_en as "creadoEn"
    from public.eventos_auditoria`;

export function crearRepoAuditoria(consultar: Consultar): RepoAuditoria {
  return {
    async registrar(evento) {
      await consultar(
        `insert into public.eventos_auditoria (actor_id, actor_rol, entidad, entidad_id, accion, datos)
         values ($1, $2, $3, $4, $5, $6)`,
        [
          evento.actorId ?? null,
          evento.actorRol ?? null,
          evento.entidad,
          evento.entidadId ?? null,
          evento.accion,
          JSON.stringify(evento.datos ?? {}),
        ],
      );
    },

    listar: (entidad, entidadId) =>
      consultar<EventoAuditoria>(
        `${SELECT} where entidad = $1 and entidad_id = $2 order by creado_en desc limit 200`,
        [entidad, entidadId],
      ),
  };
}
