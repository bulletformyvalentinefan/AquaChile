// Acceso a datos de las conversaciones del asistente.
import type { Consultar } from '../../db.js';
import type {
  ContextoConversacionTipo,
  Conversacion,
  MensajeConversacion,
  TipoMensaje,
} from './conversaciones.model.js';

export interface RepoConversaciones {
  listar(usuarioId: string): Promise<Conversacion[]>;
  obtener(id: string, usuarioId: string): Promise<Conversacion | null>;
  ultimaPorContexto(
    usuarioId: string,
    tipo: ContextoConversacionTipo,
    contextoId: string | null,
  ): Promise<Conversacion | null>;
  crear(datos: {
    usuarioId: string;
    titulo: string;
    contextoTipo: ContextoConversacionTipo;
    contextoId: string | null;
  }): Promise<Conversacion>;
  tocar(id: string): Promise<void>;
  renombrar(id: string, titulo: string): Promise<void>;
  archivar(id: string, usuarioId: string): Promise<boolean>;
  eliminar(id: string, usuarioId: string): Promise<boolean>;
  actualizarContexto(
    id: string,
    usuarioId: string,
    tipo: ContextoConversacionTipo,
    contextoId: string | null,
  ): Promise<boolean>;
  mensajes(conversacionId: string): Promise<MensajeConversacion[]>;
  eliminarMensaje(id: string): Promise<void>;
  agregarMensaje(datos: {
    conversacionId: string;
    rol: 'usuario' | 'asistente';
    texto: string;
    tipo?: TipoMensaje;
    metadata?: Record<string, unknown>;
    aviso?: string | null;
    modelo?: string | null;
  }): Promise<MensajeConversacion>;
}

const CAMPOS = `c.id, c.usuario_id as "usuarioId", c.titulo,
  c.contexto_tipo as "contextoTipo", c.contexto_id as "contextoId",
  c.creado_en as "creadoEn", c.actualizado_en as "actualizadoEn",
  c.archivada_en as "archivadaEn",
  (select m.texto from conversacion_mensajes m
    where m.conversacion_id = c.id
    order by m.creado_en desc, m.id desc
    limit 1) as "ultimoMensaje",
  (select m.rol from conversacion_mensajes m
    where m.conversacion_id = c.id
    order by m.creado_en desc, m.id desc
    limit 1) as "ultimoRol"`;

const CAMPOS_MENSAJE = `id, conversacion_id as "conversacionId", rol, texto,
  tipo, metadata, aviso, modelo, creado_en as "creadoEn"`;

export function crearRepoConversaciones(consultar: Consultar): RepoConversaciones {
  return {
    listar: (usuarioId) =>
      consultar<Conversacion>(
        `select ${CAMPOS}
           from conversaciones c
          where c.usuario_id = $1 and c.archivada_en is null
            and exists (select 1 from conversacion_mensajes m where m.conversacion_id = c.id)
          order by c.actualizado_en desc, c.id desc`,
        [usuarioId],
      ),

    async obtener(id, usuarioId) {
      const [fila] = await consultar<Conversacion>(
        `select ${CAMPOS}
           from conversaciones c
          where c.id = $1 and c.usuario_id = $2 and c.archivada_en is null`,
        [id, usuarioId],
      );
      return fila ?? null;
    },

    async ultimaPorContexto(usuarioId, tipo, contextoId) {
      const [fila] = await consultar<Conversacion>(
        `select ${CAMPOS}
           from conversaciones c
          where c.usuario_id = $1
            and c.contexto_tipo = $2
            and c.contexto_id is not distinct from $3
            and c.archivada_en is null
          order by c.actualizado_en desc, c.id desc
          limit 1`,
        [usuarioId, tipo, contextoId],
      );
      return fila ?? null;
    },

    async crear(datos) {
      const [fila] = await consultar<Conversacion>(
        `insert into conversaciones (usuario_id, titulo, contexto_tipo, contexto_id)
         values ($1, $2, $3, $4)
         returning id, usuario_id as "usuarioId", titulo,
           contexto_tipo as "contextoTipo", contexto_id as "contextoId",
           creado_en as "creadoEn", actualizado_en as "actualizadoEn",
           archivada_en as "archivadaEn", null::text as "ultimoMensaje",
           null::text as "ultimoRol"`,
        [datos.usuarioId, datos.titulo, datos.contextoTipo, datos.contextoId],
      );
      return fila;
    },

    async tocar(id) {
      await consultar('update conversaciones set actualizado_en = now() where id = $1', [id]);
    },

    async renombrar(id, titulo) {
      await consultar('update conversaciones set titulo = $2 where id = $1', [id, titulo]);
    },

    async archivar(id, usuarioId) {
      const filas = await consultar<{ id: string }>(
        `update conversaciones
            set archivada_en = now(), actualizado_en = now()
          where id = $1 and usuario_id = $2 and archivada_en is null
          returning id`,
        [id, usuarioId],
      );
      return filas.length > 0;
    },

    async eliminar(id, usuarioId) {
      const filas = await consultar<{ id: string }>(
        `delete from conversaciones
          where id = $1 and usuario_id = $2
          returning id`,
        [id, usuarioId],
      );
      return filas.length > 0;
    },

    async actualizarContexto(id, usuarioId, tipo, contextoId) {
      const filas = await consultar<{ id: string }>(
        `update conversaciones
            set contexto_tipo = $3, contexto_id = $4, actualizado_en = now()
          where id = $1 and usuario_id = $2 and archivada_en is null
          returning id`,
        [id, usuarioId, tipo, contextoId],
      );
      return filas.length > 0;
    },

    mensajes: (conversacionId) =>
      consultar<MensajeConversacion>(
        `select ${CAMPOS_MENSAJE}
           from conversacion_mensajes
          where conversacion_id = $1
          order by creado_en, id`,
        [conversacionId],
      ),

    async eliminarMensaje(id) {
      await consultar('delete from conversacion_mensajes where id = $1', [id]);
    },

    async agregarMensaje(datos) {
      const [fila] = await consultar<MensajeConversacion>(
        `insert into conversacion_mensajes (conversacion_id, rol, texto, tipo, metadata, aviso, modelo)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning ${CAMPOS_MENSAJE}`,
        [
          datos.conversacionId,
          datos.rol,
          datos.texto,
          datos.tipo ?? 'texto',
          JSON.stringify(datos.metadata ?? {}),
          datos.aviso ?? null,
          datos.modelo ?? null,
        ],
      );
      return fila;
    },
  };
}
