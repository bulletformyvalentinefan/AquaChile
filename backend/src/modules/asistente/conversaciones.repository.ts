// Acceso a datos de las conversaciones del asistente.
import type { Consultar } from '../../db.js';
import type {
  ContextoConversacionTipo,
  Conversacion,
  MensajeConversacion,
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
  archivar(id: string, usuarioId: string): Promise<boolean>;
  mensajes(conversacionId: string): Promise<MensajeConversacion[]>;
  agregarMensaje(datos: {
    conversacionId: string;
    rol: 'usuario' | 'asistente';
    texto: string;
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
    limit 1) as "ultimoMensaje"`;

const CAMPOS_MENSAJE = `id, conversacion_id as "conversacionId", rol, texto,
  aviso, modelo, creado_en as "creadoEn"`;

export function crearRepoConversaciones(consultar: Consultar): RepoConversaciones {
  return {
    listar: (usuarioId) =>
      consultar<Conversacion>(
        `select ${CAMPOS}
           from conversaciones c
          where c.usuario_id = $1 and c.archivada_en is null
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
