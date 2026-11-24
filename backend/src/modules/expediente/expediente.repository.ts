// Vista consolidada del expediente: candidato, procesos, evaluaciones, documentos y timeline.
import type { Consultar } from '../../db.js';
import type { Candidato } from '../candidatos/candidatos.model.js';
import type { Documento } from '../documentos/documentos.model.js';
import type { Evaluacion } from '../evaluaciones/evaluaciones.model.js';
import type { Mensaje } from '../notificaciones/notificaciones.model.js';
import type { Postulacion } from '../postulaciones/postulaciones.model.js';
import type { Solicitud } from '../solicitudes/solicitudes.model.js';
import type { EventoAuditoria } from '../auditoria/auditoria.repository.js';

export interface Expediente {
  candidato: Candidato;
  postulaciones: Postulacion[];
  solicitudes: Solicitud[];
  evaluaciones: Evaluacion[];
  documentos: Documento[];
  mensajes: Mensaje[];
  timeline: EventoAuditoria[];
}

export interface RepoExpediente {
  obtener(candidatoId: string): Promise<Expediente | null>;
}

const SOLICITUD_SELECT = `
  select s.id, s.candidato_id as "candidatoId", c.nombre as "candidatoNombre",
         s.cargo, s.familia, to_char(s.fecha_solicitud, 'YYYY-MM-DD') as "fechaSolicitud",
         s.estado, s.etapa_planner as "etapaPlanner",
         to_char(s.fecha_entrevista, 'YYYY-MM-DD') as "fechaEntrevista",
         to_char(s.hora_entrevista, 'HH24:MI') as "horaEntrevista",
         s.teams_meeting_id as "teamsMeetingId", s.join_web_url as "joinWebUrl",
         s.calendario_tipo as "calendarioTipo", s.calendar_event_url as "calendarEventUrl",
         s.google_event_id as "googleEventId", s.transcript_status as "transcriptStatus",
         s.transcript_text as "transcriptText", s.responsable_id as "responsableId",
         u.nombre as "responsableNombre", s.observaciones, s.creado_en as "creadoEn",
         s.actualizado_en as "actualizadoEn", s.sharepoint_folder_id as "sharepointFolderId",
         s.sharepoint_folder_url as "sharepointFolderUrl", s.sync_estado as "syncEstado",
         s.last_sync_at as "lastSyncAt", ev.resultado as "categoria"
    from public.solicitudes s
    join public.candidatos c on c.id = s.candidato_id
    left join public.usuarios u on u.id = s.responsable_id
    left join lateral (
      select resultado from public.evaluaciones
       where solicitud_id = s.id and estado = 'Completada'
       order by actualizado_en desc limit 1
    ) ev on true`;

export function crearRepoExpediente(consultar: Consultar): RepoExpediente {
  return {
    async obtener(candidatoId) {
      const [candidato] = await consultar<Candidato>(
        `select id, nombre, correo, telefono, cargo, familia,
                creado_en as "creadoEn", actualizado_en as "actualizadoEn"
           from public.candidatos where id = $1`,
        [candidatoId],
      );
      if (!candidato) return null;

      const [postulaciones, solicitudes] = await Promise.all([
        consultar<Postulacion>(
          `select p.id, p.nombre, p.correo, p.telefono, p.cargo, p.familia,
                  p.requisicion_id as "requisicionId", r.titulo as "requisicionTitulo",
                  p.fuente, p.consentimiento_version as "consentimientoVersion",
                  p.motivo_rechazo as "motivoRechazo", p.mensaje, p.cv_url as "cvUrl", p.cv_nombre as "cvNombre",
                  p.estado, p.consentimiento_en as "consentimientoEn",
                  p.creado_en as "creadoEn", p.actualizado_en as "actualizadoEn"
             from public.postulaciones p
             left join public.requisiciones r on r.id = p.requisicion_id
            where lower(p.correo) = lower($1) order by p.creado_en desc`,
          [candidato.correo],
        ),
        consultar<Solicitud>(`${SOLICITUD_SELECT} where s.candidato_id = $1 order by s.creado_en desc`, [candidatoId]),
      ]);

      const solicitudIds = solicitudes.map((s) => s.id);
      const [evaluaciones, documentos, mensajes, timeline] = await Promise.all([
        solicitudIds.length
          ? consultar<Evaluacion>(
              `select id, solicitud_id as "solicitudId", to_char(fecha_evaluacion, 'YYYY-MM-DD') as "fechaEvaluacion",
                      resultado, observaciones, estado, creado_en as "creadoEn", actualizado_en as "actualizadoEn"
                 from public.evaluaciones where solicitud_id = any($1::uuid[])`,
              [solicitudIds],
            )
          : Promise.resolve([]),
        solicitudIds.length
          ? consultar<Documento>(
              `select id, solicitud_id as "solicitudId", tipo, nombre_original as "nombreOriginal",
                      mime, bytes, url, proveedor, item_id as "itemId", creado_en as "creadoEn"
                 from public.documentos where solicitud_id = any($1::uuid[]) order by creado_en desc`,
              [solicitudIds],
            )
          : Promise.resolve([]),
        consultar<Mensaje>(
          `select id, candidato_id as "candidatoId", solicitud_id as "solicitudId",
                  postulacion_id as "postulacionId", destinatario, plantilla, asunto, cuerpo,
                  estado, intentos, proximo_intento as "proximoIntento", ultimo_error as "ultimoError",
                  metadata, creado_en as "creadoEn", enviado_en as "enviadoEn"
             from public.mensajes
            where candidato_id = $1 or solicitud_id = any($2::uuid[])
            order by creado_en desc limit 100`,
          [candidatoId, solicitudIds],
        ),
        consultar<EventoAuditoria>(
          `select e.id, e.actor_id as "actorId", u.nombre as "actorNombre", e.actor_rol as "actorRol",
                  e.entidad, e.entidad_id as "entidadId", e.accion, e.datos, e.creado_en as "creadoEn"
             from public.eventos_auditoria e
             left join public.usuarios u on u.id = e.actor_id
            where (e.entidad = 'candidato' and e.entidad_id = $1)
               or (e.entidad = 'solicitud' and e.entidad_id = any($2::uuid[]))
            order by e.creado_en desc limit 200`,
          [candidatoId, solicitudIds],
        ),
      ]);

      return { candidato, postulaciones, solicitudes, evaluaciones, documentos, mensajes, timeline };
    },
  };
}
