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
