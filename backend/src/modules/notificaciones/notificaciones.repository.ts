// Persistencia de la cola de mensajes. El worker reclama con FOR UPDATE SKIP LOCKED.
import type { Consultar } from '../../db.js';
import type { FiltrosMensaje, Mensaje, NuevoMensaje } from './notificaciones.model.js';

export interface RepoMensajes {
  crear(datos: NuevoMensaje): Promise<Mensaje>;
  listar(filtros: FiltrosMensaje): Promise<Mensaje[]>;
  reclamar(limite: number): Promise<Mensaje[]>;
  marcarEnviado(id: string): Promise<void>;
  marcarError(id: string, error: string, reintentable: boolean): Promise<void>;
  reintentar(id: string): Promise<void>;
}

const COLUMNAS = `
  id,
  candidato_id    as "candidatoId",
  solicitud_id    as "solicitudId",
  postulacion_id  as "postulacionId",
  destinatario,
  plantilla,
  asunto,
  cuerpo,
  estado,
  intentos,
  proximo_intento as "proximoIntento",
  ultimo_error    as "ultimoError",
  metadata,
  creado_en       as "creadoEn",
  enviado_en      as "enviadoEn"
`;

export function crearRepoMensajes(consultar: Consultar): RepoMensajes {
  return {
    async crear(d) {
      const [fila] = await consultar<Mensaje>(
        `insert into public.mensajes
           (candidato_id, solicitud_id, postulacion_id, destinatario, plantilla, asunto, cuerpo, metadata)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         returning ${COLUMNAS}`,
        [
          d.candidatoId ?? null,
          d.solicitudId ?? null,
          d.postulacionId ?? null,
          d.destinatario,
          d.plantilla,
          d.asunto,
          d.cuerpo,
          JSON.stringify(d.metadata ?? {}),
        ],
      );
      return fila;
    },

    async listar(f) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const where: string[] = [];
      if (f.solicitudId) where.push(`solicitud_id = ${p(f.solicitudId)}`);
      if (f.candidatoId) where.push(`candidato_id = ${p(f.candidatoId)}`);
      if (f.postulacionId) where.push(`postulacion_id = ${p(f.postulacionId)}`);
      if (f.estado) where.push(`estado = ${p(f.estado)}`);
      const filtro = where.length ? ` where ${where.join(' and ')}` : '';
      const limit = p(f.limit ?? 100);
      const offset = p(f.offset ?? 0);
      return consultar<Mensaje>(
        `select ${COLUMNAS} from public.mensajes${filtro} order by creado_en desc, id desc limit ${limit} offset ${offset}`,
        params,
      );
    },

    // Devuelve a la cola los mensajes que quedaron "procesando" si el proceso murió.
    async reclamar(limite) {
      await consultar(
        `update public.mensajes
            set estado = 'pendiente', proximo_intento = now()
          where estado = 'procesando' and proximo_intento < now()`,
      );
      return consultar<Mensaje>(
        `update public.mensajes
            set estado = 'procesando', intentos = intentos + 1,
                proximo_intento = now() + interval '5 minutes'
          where id in (
            select id from public.mensajes
             where estado = 'pendiente' and proximo_intento <= now()
             order by creado_en
             limit $1
             for update skip locked
          )
          returning ${COLUMNAS}`,
        [limite],
      );
    },

    async marcarEnviado(id) {
      await consultar(
        `update public.mensajes
            set estado = 'enviado', enviado_en = now(), ultimo_error = null
          where id = $1`,
        [id],
      );
    },

    // Los errores permanentes no se reintentan; los transitorios esperan más
    // entre intentos para sobrevivir a una caída de red.
    async marcarError(id, error, reintentable) {
      await consultar(
        `update public.mensajes
            set estado = case when $3 and intentos < 5 then 'pendiente' else 'error' end,
                ultimo_error = $2,
                proximo_intento = case
                  when not $3 or intentos >= 5 then now()
                  when intentos = 1 then now() + interval '1 minute'
                  when intentos = 2 then now() + interval '5 minutes'
                  when intentos = 3 then now() + interval '15 minutes'
                  when intentos = 4 then now() + interval '1 hour'
                  else now() + interval '6 hours'
                end
          where id = $1`,
        [id, error, reintentable],
      );
    },

    async reintentar(id) {
      await consultar(
        `update public.mensajes
            set estado = 'pendiente', intentos = 0, proximo_intento = now(), ultimo_error = null
          where id = $1`,
        [id],
      );
    },
  };
}
