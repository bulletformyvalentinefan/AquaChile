// Propuestas de acciones del agente. La ejecución solo ocurre después de una
// confirmación explícita del usuario y queda registrada con su resultado.
import type { Consultar } from '../../db.js';

export type EstadoAccion = 'propuesta' | 'cancelada' | 'ejecutada' | 'error' | 'expirada';

export interface AccionAsistente {
  id: string;
  conversacionId: string;
  usuarioId: string;
  herramienta: string;
  argumentos: Record<string, unknown>;
  resumen: string;
  estado: EstadoAccion;
  resultado: Record<string, unknown> | null;
  error: string | null;
  claveIdempotencia: string;
  expiraEn: string;
  creadoEn: string;
  confirmadoEn: string | null;
  ejecutadoEn: string | null;
}

export interface NuevaAccion {
  conversacionId: string;
  usuarioId: string;
  herramienta: string;
  argumentos: Record<string, unknown>;
  resumen: string;
  claveIdempotencia: string;
  expiraEn: string;
}

export interface RepoAcciones {
  crear(datos: NuevaAccion): Promise<AccionAsistente>;
  obtener(id: string, usuarioId: string): Promise<AccionAsistente | null>;
  // Reclama una propuesta de forma atómica antes de ejecutarla: solo una
  // confirmación concurrente obtiene la fila. Evita duplicar correos o reuniones.
  reclamar(id: string, usuarioId: string): Promise<AccionAsistente | null>;
  listarPendientes(conversacionId: string): Promise<AccionAsistente[]>;
  marcarEjecutada(id: string, resultado: Record<string, unknown>): Promise<AccionAsistente | null>;
  marcarCancelada(id: string): Promise<AccionAsistente | null>;
  marcarError(id: string, error: string): Promise<AccionAsistente | null>;
  marcarExpirada(id: string): Promise<void>;
}

const CAMPOS = `id,
  conversacion_id    as "conversacionId",
  usuario_id         as "usuarioId",
  herramienta,
  argumentos,
  resumen,
  estado,
  resultado,
  error,
  clave_idempotencia as "claveIdempotencia",
  expira_en          as "expiraEn",
  creado_en          as "creadoEn",
  confirmado_en      as "confirmadoEn",
  ejecutado_en       as "ejecutadoEn"`;

export function crearRepoAcciones(consultar: Consultar): RepoAcciones {
  return {
    async crear(datos) {
      const [fila] = await consultar<AccionAsistente>(
        `insert into public.asistente_acciones
           (conversacion_id, usuario_id, herramienta, argumentos, resumen, clave_idempotencia, expira_en)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning ${CAMPOS}`,
        [
          datos.conversacionId,
          datos.usuarioId,
          datos.herramienta,
          JSON.stringify(datos.argumentos),
          datos.resumen,
          datos.claveIdempotencia,
          datos.expiraEn,
        ],
      );
      return fila;
    },

    async obtener(id, usuarioId) {
      const [fila] = await consultar<AccionAsistente>(
        `select ${CAMPOS}
           from public.asistente_acciones
          where id = $1 and usuario_id = $2`,
        [id, usuarioId],
      );
      return fila ?? null;
    },

    async reclamar(id, usuarioId) {
      const [fila] = await consultar<AccionAsistente>(
        `update public.asistente_acciones
            set confirmado_en = now()
          where id = $1 and usuario_id = $2 and estado = 'propuesta'
            and confirmado_en is null and expira_en > now()
          returning ${CAMPOS}`,
        [id, usuarioId],
      );
      return fila ?? null;
    },

    listarPendientes: (conversacionId) =>
      consultar<AccionAsistente>(
        `select ${CAMPOS}
           from public.asistente_acciones
          where conversacion_id = $1 and estado = 'propuesta'
            and confirmado_en is null and expira_en > now()
          order by creado_en desc
          limit 20`,
        [conversacionId],
      ),

    async marcarEjecutada(id, resultado) {
      const [fila] = await consultar<AccionAsistente>(
        `update public.asistente_acciones
            set estado = 'ejecutada',
                resultado = $2,
                confirmado_en = coalesce(confirmado_en, now()),
                ejecutado_en = now()
          where id = $1 and estado = 'propuesta'
          returning ${CAMPOS}`,
        [id, JSON.stringify(resultado)],
      );
      return fila ?? null;
    },

    async marcarCancelada(id) {
      const [fila] = await consultar<AccionAsistente>(
        `update public.asistente_acciones
            set estado = 'cancelada', confirmado_en = now()
          where id = $1 and estado = 'propuesta' and confirmado_en is null
          returning ${CAMPOS}`,
        [id],
      );
      return fila ?? null;
    },

    async marcarError(id, error) {
      const [fila] = await consultar<AccionAsistente>(
        `update public.asistente_acciones
            set estado = 'error', error = $2, confirmado_en = now()
          where id = $1 and estado = 'propuesta'
          returning ${CAMPOS}`,
        [id, error],
      );
      return fila ?? null;
    },

    async marcarExpirada(id) {
      await consultar(
        `update public.asistente_acciones
            set estado = 'expirada'
          where id = $1 and estado = 'propuesta'`,
        [id],
      );
    },
  };
}
