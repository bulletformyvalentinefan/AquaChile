// Documentos: valida, extrae texto y sube el binario a SharePoint. Postgres
// guarda solo metadatos y el enlace.
import { randomUUID } from 'node:crypto';
import { HttpError, noEncontrado } from '../../errores.js';
import { rutaCarpeta } from '../m365/carpetas.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { ClienteM365, WorkspaceM365 } from '../m365/m365.model.js';
import type { RepoM365 } from '../m365/m365.repository.js';
import { extraerTexto } from './documentos.extraer.js';
import type { CvPublico, Documento, TipoDocumento } from './documentos.model.js';
import type { RepoDocumentos } from './documentos.repository.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';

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
  auditoria?: ServicioAuditoria;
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

// Carpeta por postulante con un identificador único, como pide el flujo público.
function nombreCarpetaSeguro(nombre: string): string {
  const limpio = nombre.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${limpio || 'Postulante'} - ${randomUUID().slice(0, 8)}`;
}

export function crearServicioDocumentos({ documentos, solicitudes, cliente, workspace, auditoria }: Deps) {
  async function exigirSolicitud(id: string) {
    if (!(await solicitudes.obtener(id))) throw noEncontrado('Solicitud');
  }

  // El evaluador solo ve y sube documentos de sus solicitudes asignadas.
  // La jefatura puede leer todos los documentos en modo lectura.
  async function exigirAcceso(solicitudId: string, usuario?: Usuario) {
    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (usuario?.rol === 'evaluador' && solicitud.responsableId !== usuario.id) throw noEncontrado('Solicitud');
  }

  // Devuelve el id de la carpeta de SharePoint de la solicitud, creándola si no existe.
  async function carpetaDe(solicitudId: string): Promise<{ workspace: WorkspaceM365; folderId: string }> {
    const ws = await workspace.obtener();
    if (!ws) throw new HttpError(503, 'Microsoft 365 no está configurado');

    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (solicitud.sharepointFolderId) return { workspace: ws, folderId: solicitud.sharepointFolderId };

    const ruta = rutaCarpeta(solicitud);
    const carpeta = await cliente.asegurarRuta(ws, ruta);
    await solicitudes.marcarSync(solicitudId, {
      sharepointFolderId: carpeta.id,
      sharepointFolderUrl: carpeta.webUrl,
      sharepointFolderPath: ruta.join('/'),
    });
    return { workspace: ws, folderId: carpeta.id };
  }

  return {
    async listar(solicitudId: string, usuario?: Usuario): Promise<Documento[]> {
      await exigirAcceso(solicitudId, usuario);
      return documentos.listar(solicitudId);
    },

    async subir(
      solicitudId: string,
      tipo: TipoDocumento,
      archivo: { nombre: string; mime: string; contenido: Buffer },
      creadoPor: string,
      usuario?: Usuario,
    ): Promise<Documento> {
      await exigirAcceso(solicitudId, usuario);
      const { nombreOriginal, mime } = validarArchivo(tipo, archivo);
      const textoExtraido = await extraerTexto(archivo.contenido, nombreOriginal, mime);

      const carpeta = await carpetaDe(solicitudId);
      const item = await cliente.subirArchivo(carpeta.workspace, carpeta.folderId, nombreOriginal, archivo.contenido, mime);

      const documento = await documentos.guardar({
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
      await auditoria?.registrar({
        actorId: usuario?.id ?? creadoPor,
        actorRol: usuario?.rol ?? null,
        entidad: 'documento',
        entidadId: documento.id,
        accion: 'documento_subido',
        datos: { solicitudId, tipo, nombreOriginal },
      });
      return documento;
    },

    // CV subido desde el portal público: queda en una bandeja hasta que la postulación se acepte.
    async subirCvPublico(
      archivo: { nombre: string; mime: string; contenido: Buffer },
      nombrePostulante = 'Postulante',
    ): Promise<CvPublico> {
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
      const carpeta = await cliente.asegurarRuta(ws, [
        CARPETA_CV_PUBLICO,
        periodo,
        nombreCarpetaSeguro(nombrePostulante),
      ]);
      const nombre = nombreCvSeguro(nombreOriginal);
      const mime = MIMES_CV[ext];
      const item = await cliente.subirArchivo(ws, carpeta.id, nombre, archivo.contenido, mime);
      if (!item.url) throw new HttpError(502, 'SharePoint no devolvió el enlace del CV');
      // Extrae el texto para que Salmi y el informe puedan leer el CV público.
      const textoExtraido = await extraerTexto(archivo.contenido, nombre, mime);
      return { nombre, mime, bytes: archivo.contenido.length, url: item.url, itemId: item.id, textoExtraido };
    },

    // Registra el CV público de inmediato; el worker lo mueve después.
    async registrarCv(solicitudId: string, cv: CvPublico): Promise<Documento> {
      await exigirSolicitud(solicitudId);
      return documentos.guardar({
        solicitudId,
        tipo: 'cv',
        nombreOriginal: cv.nombre,
        mime: cv.mime,
        bytes: cv.bytes,
        url: cv.url,
        proveedor: 'sharepoint',
        itemId: cv.itemId,
        textoExtraido: cv.textoExtraido,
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

    async obtener(id: string, usuario?: Usuario) {
      const documento = await documentos.obtener(id);
      if (!documento) throw noEncontrado('Documento');
      await exigirAcceso(documento.solicitudId, usuario);
      return documento;
    },

    // Descarga autenticada: el backend sirve el binario de Graph para no
    // depender de una sesión de SharePoint en el navegador.
    async descargar(id: string, usuario?: Usuario) {
      const documento = await documentos.obtener(id);
      if (!documento) throw noEncontrado('Documento');
      await exigirAcceso(documento.solicitudId, usuario);
      if (!documento.itemId) return { documento, archivo: null };
      const ws = await workspace.obtener();
      if (!ws) return { documento, archivo: null };
      const archivo = await cliente.descargarArchivo(ws, documento.itemId);
      return { documento, archivo };
    },
  };
}

export type ServicioDocumentos = ReturnType<typeof crearServicioDocumentos>;
