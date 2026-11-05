import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import { extraerTexto } from './documentos.extraer.js';
import type { Documento, TipoDocumento } from './documentos.model.js';
import type { RepoDocumentos } from './documentos.repository.js';

const MAX_BYTES = 5 * 1024 * 1024;

// Formatos aceptados por carpeta (se valida también en el navegador).
const EXTENSIONES: Record<TipoDocumento, string[]> = {
  cv: ['.pdf'],
  entrevista: ['.doc', '.docx'],
  informe: ['.xls', '.xlsx'],
};

interface Deps {
  documentos: RepoDocumentos;
  solicitudes: RepoSolicitudes;
}

export function crearServicioDocumentos({ documentos, solicitudes }: Deps) {
  async function exigirSolicitud(id: string) {
    if (!(await solicitudes.obtener(id))) throw noEncontrado('Solicitud');
  }

  return {
    async listar(solicitudId: string): Promise<Documento[]> {
      await exigirSolicitud(solicitudId);
      return documentos.listar(solicitudId);
    },

    async subir(
      solicitudId: string,
      tipo: TipoDocumento,
      archivo: { nombre: string; mime: string; contenido: Buffer },
      creadoPor: string,
    ): Promise<Documento> {
      await exigirSolicitud(solicitudId);
      if (!archivo.contenido.length) throw new HttpError(400, 'El archivo está vacío');
      if (archivo.contenido.length > MAX_BYTES) throw new HttpError(413, 'El archivo supera los 5 MB');
      const nombreOriginal = archivo.nombre.trim().slice(0, 200);
      if (!nombreOriginal) throw new HttpError(400, 'Falta el nombre del archivo');
      if (!EXTENSIONES[tipo].some((ext) => nombreOriginal.toLowerCase().endsWith(ext))) {
        throw new HttpError(400, `Formato no permitido. Usa ${EXTENSIONES[tipo].join(', ')}`);
      }
      const mime = archivo.mime.trim() || 'application/octet-stream';
      return documentos.guardar({
        solicitudId,
        tipo,
        nombreOriginal,
        mime,
        bytes: archivo.contenido.length,
        contenido: archivo.contenido,
        url: null,
        textoExtraido: await extraerTexto(archivo.contenido, nombreOriginal, mime),
        creadoPor,
      });
    },

    // Enlace recibido en la postulación pública (por ejemplo, el CV).
    async registrarEnlace(
      solicitudId: string,
      tipo: TipoDocumento,
      nombreOriginal: string,
      url: string,
      creadoPor: string | null,
    ): Promise<Documento> {
      await exigirSolicitud(solicitudId);
      if (!/^https?:\/\//i.test(url)) throw new HttpError(400, 'El enlace del documento no es válido');
      return documentos.guardar({
        solicitudId,
        tipo,
        nombreOriginal: nombreOriginal.trim().slice(0, 200) || 'Documento',
        mime: 'text/uri-list',
        bytes: 0,
        contenido: null,
        url,
        textoExtraido: null,
        creadoPor,
      });
    },

    async obtener(id: string) {
      const documento = await documentos.obtener(id);
      if (!documento) throw noEncontrado('Documento');
      return documento;
    },
  };
}

export type ServicioDocumentos = ReturnType<typeof crearServicioDocumentos>;
