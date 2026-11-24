// Registro de eventos de auditoría. No guarda PII innecesaria.
import type { Consultar } from '../../db.js';

export interface EventoAuditoria {
  id: string;
  actorId: string | null;
  actorNombre: string | null;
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
  select e.id, e.actor_id as "actorId", u.nombre as "actorNombre", e.actor_rol as "actorRol",
         e.entidad, e.entidad_id as "entidadId", e.accion, e.datos, e.creado_en as "creadoEn"
    from public.eventos_auditoria e
    left join public.usuarios u on u.id = e.actor_id`;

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
        `${SELECT} where e.entidad = $1 and e.entidad_id = $2 order by e.creado_en desc limit 200`,
        [entidad, entidadId],
      ),
  };
}
