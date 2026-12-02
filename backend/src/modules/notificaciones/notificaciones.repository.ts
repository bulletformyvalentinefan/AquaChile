// Persistencia de la cola de mensajes. El worker reclama con FOR UPDATE SKIP LOCKED.
import type { Consultar } from '../../db.js';
import type { FiltrosMensaje, Mensaje, NuevoMensaje, ResumenMensajes } from './notificaciones.model.js';

export interface RepoMensajes {
  crear(datos: NuevoMensaje): Promise<Mensaje | null>;
  listar(filtros: FiltrosMensaje): Promise<Mensaje[]>;
  reclamar(limite: number): Promise<Mensaje[]>;
  reservarCupo(limite: number, maximo: number): Promise<number>;
  marcarEnviado(id: string, proveedorId: string | null): Promise<void>;
  marcarError(id: string, error: string, reintentable: boolean): Promise<void>;
  reintentar(id: string): Promise<void>;
  enviadosHoy(): Promise<number>;
  bloqueado(correo: string): Promise<boolean>;
  bloquear(correo: string, motivo: string): Promise<void>;
  registrarEntrega(proveedorId: string, estado: string, evento: Record<string, unknown>): Promise<void>;
  resumen(): Promise<ResumenMensajes>;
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
  proveedor_id    as "proveedorId",
  entrega_estado  as "entregaEstado",
  entrega_en      as "entregaEn",
  eventos,
  clave,
  creado_en       as "creadoEn",
  enviado_en      as "enviadoEn"
`;

export function crearRepoMensajes(consultar: Consultar): RepoMensajes {
  return {
    async crear(d) {
      const [fila] = await consultar<Mensaje>(
        `insert into public.mensajes
           (candidato_id, solicitud_id, postulacion_id, destinatario, plantilla, asunto, cuerpo, metadata, clave)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         on conflict (clave) where clave is not null do nothing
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
          d.clave ?? null,
        ],
      );
      return fila ?? null;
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

    // Reserva cupo diario de forma atómica. Si el día cambió, reinicia el contador.
    async reservarCupo(limite, maximo) {
      const [fila] = await consultar<{ cupo: number }>(
        `update public.mensajes_control
            set enviados = case
                  when dia = ((now() at time zone 'America/Santiago')::date) then enviados + $1
                  else $1
                end,
                dia = ((now() at time zone 'America/Santiago')::date)
          where id = 1
            and (
              dia <> ((now() at time zone 'America/Santiago')::date)
              or enviados + $1 <= $2
            )
            and exists (
              select 1 from public.mensajes
               where estado = 'pendiente' and proximo_intento <= now()
            )
          returning $1::int as cupo`,
        [limite, maximo],
      );
      return fila?.cupo ?? 0;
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
             order by case
               when plantilla in ('entrevista_agendada', 'entrevista_reagendada', 'entrevista_cancelada',
                                  'recordatorio_entrevista', 'soporte_solicitud') then 0
               when plantilla = 'informacion_adicional' then 1
               else 2
             end, creado_en
             limit $1
             for update skip locked
          )
          returning ${COLUMNAS}`,
        [limite],
      );
    },

    async marcarEnviado(id, proveedorId) {
      await consultar(
        `update public.mensajes
            set estado = 'enviado', enviado_en = now(), ultimo_error = null,
                proveedor_id = coalesce($2, proveedor_id)
          where id = $1`,
        [id, proveedorId],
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

    async enviadosHoy() {
      const [fila] = await consultar<{ total: number }>(
        `select count(*)::int as total
           from public.mensajes
          where enviado_en >= date_trunc('day', now() at time zone 'America/Santiago') at time zone 'America/Santiago'`,
      );
      return fila?.total ?? 0;
    },

    async bloqueado(correo) {
      const [fila] = await consultar<{ existe: boolean }>(
        `select exists(select 1 from public.correos_bloqueados where correo = $1) as existe`,
        [correo],
      );
      return fila?.existe ?? false;
    },

    async bloquear(correo, motivo) {
      await consultar(
        `insert into public.correos_bloqueados (correo, motivo) values ($1, $2)
         on conflict (correo) do update set motivo = excluded.motivo`,
        [correo.toLowerCase(), motivo],
      );
    },

    async registrarEntrega(proveedorId, estado, evento) {
      await consultar(
        `update public.mensajes
            set entrega_estado = case
                  when $2 in ('entregado','abierto','rebotado','invalido','queja','bloqueado','error') then $2
                  when entrega_estado in ('entregado','abierto','rebotado','invalido','queja','bloqueado','error') then entrega_estado
                  else $2
                end,
                entrega_en = case
                  when $2 in ('entregado','abierto','rebotado','invalido','queja','bloqueado','error') then now()
                  when entrega_estado in ('entregado','abierto','rebotado','invalido','queja','bloqueado','error') then entrega_en
                  else now()
                end,
                eventos = eventos || $3::jsonb,
                ultimo_error = case
                  when $2 = 'error' then coalesce($3::jsonb->0->>'reason', 'Error de entrega')
                  else ultimo_error
                end,
                estado = case when $2 = 'error' then 'error' else estado end
          where proveedor_id = $1`,
        [proveedorId, estado, JSON.stringify([evento])],
      );
    },

    async resumen() {
      const [fila] = await consultar<ResumenMensajes>(
        `select
           count(*) filter (where estado = 'pendiente')::int as pendientes,
           count(*) filter (where estado = 'enviado')::int as enviados,
           count(*) filter (where entrega_estado = 'entregado')::int as entregados,
           count(*) filter (where entrega_estado in ('rebotado', 'invalido', 'queja', 'bloqueado'))::int as rebotados,
           count(*) filter (where estado = 'error')::int as errores
         from public.mensajes
        where creado_en >= now() - interval '30 days'`,
      );
      return fila ?? { pendientes: 0, enviados: 0, entregados: 0, rebotados: 0, errores: 0 };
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
