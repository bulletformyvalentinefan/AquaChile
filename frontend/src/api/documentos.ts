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
