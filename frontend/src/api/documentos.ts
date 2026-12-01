// Documentos de una solicitud: metadata, carga y descarga autenticada.
import type { Documento, TipoDocumento } from '../lib/types';
import { leerSesion } from '../lib/sesion';
import { API_URL, ErrorApi, pedir } from './cliente';

export const apiDocumentos = {
  listar: (solicitudId: string) => pedir<Documento[]>(`/api/solicitudes/${solicitudId}/documentos`),

  subir: (solicitudId: string, tipo: TipoDocumento, archivo: File) =>
    pedir<Documento>(`/api/solicitudes/${solicitudId}/documentos/${tipo}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'x-nombre-archivo': encodeURIComponent(archivo.name),
        'x-mime': archivo.type || 'application/octet-stream',
      },
      body: archivo,
    }),

  descargar: async (documento: Documento) => {
    // En SharePoint (incluido el CV de la postulación) se abre por su enlace.
    if (documento.url) {
      const enlace = new URL(documento.url);
      if (!['http:', 'https:'].includes(enlace.protocol)) throw new ErrorApi(400, 'Enlace de documento inválido');
      window.open(enlace.href, '_blank', 'noopener,noreferrer');
      return;
    }
    const headers = new Headers();
    const sesion = leerSesion();
    if (sesion) headers.set('x-usuario-id', sesion.id);
    const res = await fetch(`${API_URL}/api/documentos/${documento.id}/download`, { headers });
    if (!res.ok) throw new ErrorApi(res.status, `Error ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = documento.nombreOriginal;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Algunos navegadores cancelan la descarga si el blob se revoca de inmediato.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
