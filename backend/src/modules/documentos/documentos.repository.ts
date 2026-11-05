// Acceso a datos de documentos. El binario queda en la misma base (bytea).
import type { Consultar } from '../../db.js';
import type { Documento, DocumentoConContenido, TextoDocumento, TipoDocumento } from './documentos.model.js';

export interface RepoDocumentos {
  listar(solicitudId: string): Promise<Documento[]>;
  listarTextos(solicitudId: string): Promise<TextoDocumento[]>;
  obtener(id: string): Promise<DocumentoConContenido | null>;
  guardar(datos: {
    solicitudId: string;
    tipo: TipoDocumento;
    nombreOriginal: string;
    mime: string;
    bytes: number;
    contenido: Buffer | null;
    url: string | null;
    textoExtraido: string | null;
    creadoPor: string | null;
  }): Promise<Documento>;
}

const CAMPOS = `id, solicitud_id as "solicitudId", tipo,
  nombre_original as "nombreOriginal", mime, bytes, url, creado_en as "creadoEn"`;

export function crearRepoDocumentos(consultar: Consultar): RepoDocumentos {
  return {
    listar: (solicitudId) =>
      consultar<Documento>(
        `select ${CAMPOS} from documentos where solicitud_id = $1 order by creado_en desc`,
        [solicitudId],
      ),

    listarTextos: (solicitudId) =>
      consultar<TextoDocumento>(
        `select tipo, texto_extraido as "textoExtraido" from documentos where solicitud_id = $1`,
        [solicitudId],
      ),

    async obtener(id) {
      const [fila] = await consultar<DocumentoConContenido>(
        `select ${CAMPOS}, contenido, texto_extraido as "textoExtraido" from documentos where id = $1`,
        [id],
      );
      return fila ?? null;
    },

    async guardar(d) {
      const [fila] = await consultar<Documento>(
        `insert into documentos (solicitud_id, tipo, nombre_original, mime, bytes, contenido, url, texto_extraido, creado_por)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         on conflict (solicitud_id, tipo) do update set
           nombre_original = excluded.nombre_original,
           mime = excluded.mime,
           bytes = excluded.bytes,
           contenido = excluded.contenido,
           url = excluded.url,
           texto_extraido = excluded.texto_extraido,
           creado_por = excluded.creado_por,
           actualizado_en = now()
         returning ${CAMPOS}`,
        [d.solicitudId, d.tipo, d.nombreOriginal, d.mime, d.bytes, d.contenido, d.url, d.textoExtraido, d.creadoPor],
      );
      return fila;
    },
  };
}
