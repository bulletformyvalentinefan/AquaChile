// Documentos: valida, extrae texto y sube el binario a SharePoint. Postgres
// guarda solo metadatos y el enlace.
import { randomUUID } from 'node:crypto';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { ClienteM365 } from '../m365/m365.model.js';
import type { RepoM365 } from '../m365/m365.repository.js';
import { extraerTexto } from './documentos.extraer.js';
import type { CvPublico, Documento, TipoDocumento } from './documentos.model.js';
import type { RepoDocumentos } from './documentos.repository.js';

const MAX_BYTES = 5 * 1024 * 1024;
const CARPETA_CV_PUBLICO = 'Postulaciones pendientes';

// Formatos aceptados por carpeta (se valida también en el navegador).
const EXTENSIONES: Record<TipoDocumento, string[]> = {
  cv: ['.pdf', '.doc', '.docx'],
  entrevista: ['.doc', '.docx'],
  informe: ['.xls', '.xlsx'],
};

const MIMES_CV: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// Firma real de cada formato para no confiar solo en la extensión.
const FIRMAS_CV: Record<string, Buffer> = {
  '.pdf': Buffer.from('%PDF-'),
  '.doc': Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  '.docx': Buffer.from([0x50, 0x4b, 0x03, 0x04]),
};

function extensionDe(nombre: string): string {
  const i = nombre.lastIndexOf('.');
  return i >= 0 ? nombre.slice(i).toLowerCase() : '';
}

interface Deps {
  documentos: RepoDocumentos;
  solicitudes: RepoSolicitudes;
  cliente: ClienteM365;
  workspace: RepoM365;
}

function validarArchivo(
  tipo: TipoDocumento,
  archivo: { nombre: string; mime: string; contenido: Buffer },
): { nombreOriginal: string; mime: string } {
  if (!archivo.contenido.length) throw new HttpError(400, 'El archivo está vacío');
  if (archivo.contenido.length > MAX_BYTES) throw new HttpError(413, 'El archivo supera los 5 MB');
  const nombreOriginal = archivo.nombre.trim().slice(0, 200);
  if (!nombreOriginal) throw new HttpError(400, 'Falta el nombre del archivo');
  if (!EXTENSIONES[tipo].some((ext) => nombreOriginal.toLowerCase().endsWith(ext))) {
    throw new HttpError(400, `Formato no permitido. Usa ${EXTENSIONES[tipo].join(', ')}`);
  }
  return { nombreOriginal, mime: archivo.mime.trim() || 'application/octet-stream' };
}

// Nombre único para no sobrescribir el CV de otra persona con el mismo nombre de archivo.
function nombreCvSeguro(nombre: string): string {
  const ext = extensionDe(nombre);
  const base = nombre.slice(0, nombre.length - ext.length).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'CV';
  return `${base} - ${randomUUID().slice(0, 8)}${ext}`;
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
      const { nombreOriginal, mime } = validarArchivo(tipo, archivo);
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

    // CV subido desde el portal público: queda en una bandeja hasta que la postulación se acepte.
    async subirCvPublico(archivo: { nombre: string; mime: string; contenido: Buffer }): Promise<CvPublico> {
      const { nombreOriginal } = validarArchivo('cv', archivo);
      const ext = extensionDe(nombreOriginal);
      const firma = FIRMAS_CV[ext];
      if (!firma || !archivo.contenido.subarray(0, firma.length).equals(firma)) {
        throw new HttpError(400, 'El archivo del CV no es válido');
      }
      const ws = await workspace.obtener();
      if (!ws) throw new HttpError(503, 'No se pueden recibir postulaciones en este momento');
      const ahora = new Date();
      const periodo = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}`;
      const carpeta = await cliente.asegurarRuta(ws, [CARPETA_CV_PUBLICO, periodo]);
      const nombre = nombreCvSeguro(nombreOriginal);
      const mime = MIMES_CV[ext];
      const item = await cliente.subirArchivo(ws, carpeta.id, nombre, archivo.contenido, mime);
      if (!item.url) throw new HttpError(502, 'SharePoint no devolvió el enlace del CV');
      return { nombre, mime, bytes: archivo.contenido.length, url: item.url, itemId: item.id };
    },

    // Mueve el CV público a la carpeta del candidato y lo registra como documento.
    async adjuntarCv(solicitudId: string, cv: CvPublico): Promise<Documento> {
      await exigirSolicitud(solicitudId);
      let url = cv.url;
      if (cv.itemId) {
        try {
          const ws = await workspace.obtener();
          if (!ws) throw new HttpError(503, 'Microsoft 365 no está configurado');
          const folderId = await carpetaDe(solicitudId);
          const item = await cliente.moverArchivo(ws, cv.itemId, folderId, cv.nombre);
          url = item.url ?? url;
        } catch (error) {
          // shortcut: sin reintento automático; agregar outbox si el movimiento falla seguido.
          console.warn('No se pudo mover el CV a la carpeta de la solicitud:', error instanceof Error ? error.message : error);
        }
      }
      return documentos.guardar({
        solicitudId,
        tipo: 'cv',
        nombreOriginal: cv.nombre,
        mime: cv.mime,
        bytes: cv.bytes,
        url,
        proveedor: 'sharepoint',
        itemId: cv.itemId,
        textoExtraido: null,
        creadoPor: null,
      });
    },

    // Enlace recibido en una postulación antigua (solo URL, sin archivo).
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
