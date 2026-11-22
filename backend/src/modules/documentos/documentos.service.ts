// Documentos: valida, extrae texto y sube el binario a SharePoint. Postgres
// guarda solo metadatos y el enlace.
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ClienteM365 } from '../m365/m365.model.js';
import type { RepoM365 } from '../m365/m365.repository.js';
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
  cliente: ClienteM365;
  workspace: RepoM365;
}

export function crearServicioDocumentos({ documentos, solicitudes, cliente, workspace }: Deps) {
  async function exigirSolicitud(id: string) {
    if (!(await solicitudes.obtener(id))) throw noEncontrado('Solicitud');
  }

  // Devuelve el id de la carpeta de SharePoint de la solicitud, creándola si no existe.
  async function carpetaDe(solicitudId: string): Promise<string> {
    const ws = await workspace.obtener();
    if (!ws) throw new HttpError(503, 'Microsoft 365 no está configurado');

    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (solicitud.sharepointFolderId) return solicitud.sharepointFolderId;

    const fecha = solicitud.fechaSolicitud ?? new Date().toISOString().slice(0, 10);
    const [anio, mes] = fecha.split('-');
    const ruta = [anio, mes, `${solicitud.candidatoNombre} - ${solicitud.cargo}`.replace(/[\\/]/g, '-')];
    const carpeta = await cliente.asegurarRuta(ws, ruta);
    await solicitudes.marcarSync(solicitudId, {
      sharepointFolderId: carpeta.id,
      sharepointFolderUrl: carpeta.webUrl,
      sharepointFolderPath: ruta.join('/'),
    });
    return carpeta.id;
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
      const textoExtraido = await extraerTexto(archivo.contenido, nombreOriginal, mime);

      const folderId = await carpetaDe(solicitudId);
      const ws = await workspace.obtener();
      const item = await cliente.subirArchivo(ws!, folderId, nombreOriginal, archivo.contenido, mime);

      return documentos.guardar({
        solicitudId,
        tipo,
        nombreOriginal,
        mime,
        bytes: archivo.contenido.length,
        url: item.url,
        proveedor: 'sharepoint',
        itemId: item.id,
        textoExtraido,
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
        url,
        proveedor: 'base',
        itemId: null,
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
