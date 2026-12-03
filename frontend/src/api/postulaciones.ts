import type { EstadoPostulacion, NuevaPostulacion, Postulacion, RespuestaPostulacion } from '../lib/types';
import { pedir, query } from './cliente';
import { normalizarTelefono } from '../lib/validaciones';

// Convierte el PDF a base64 para enviarlo en el mismo JSON de la postulación.
async function aBase64(archivo: File): Promise<string> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

async function aCuerpo(d: NuevaPostulacion, website = '', turnstileToken = '') {
  return {
    nombre: d.nombre.trim(),
    correo: d.correo.trim().toLowerCase(),
    telefono: normalizarTelefono(d.telefono),
    cargo: d.cargo.trim(),
    familia: d.familia,
    requisicionId: d.requisicionId,
    fuente: d.fuente || 'portal',
    campana: d.campana || '',
    respuestasFiltro: d.respuestasFiltro ?? {},
    mensaje: d.mensaje.trim(),
    cv: d.cvArchivo ? { nombre: d.cvArchivo.name, base64: await aBase64(d.cvArchivo) } : undefined,
    consentimiento: d.consentimiento,
    website,
    turnstileToken: turnstileToken || undefined,
  };
}

export const apiPostulaciones = {
  crear: async (datos: NuevaPostulacion, website = '', turnstileToken = '') =>
    pedir<RespuestaPostulacion>('/api/public/postulaciones', { method: 'POST', body: JSON.stringify(await aCuerpo(datos, website, turnstileToken)) }),
  listar: (
    estado?: EstadoPostulacion,
    filtros: {
      limit?: number;
      offset?: number;
      cargo?: string;
      familia?: string;
      requisicionId?: string;
      keywords?: string;
      modo?: 'todas' | 'alguna' | 'excluir';
      soloCoincidencias?: 'true' | 'false';
    } = {},
  ) => pedir<Postulacion[]>(`/api/postulaciones${query({ estado, ...filtros })}`),
  aceptar: (id: string, responsableId: string) =>
    pedir<Postulacion>(`/api/postulaciones/${id}/aceptar`, {
      method: 'PATCH',
      body: JSON.stringify({ responsableId }),
    }),
  rechazar: (id: string, motivo?: string) =>
    pedir<Postulacion>(`/api/postulaciones/${id}/rechazar`, {
      method: 'PATCH',
      body: JSON.stringify({ motivo }),
    }),
  eliminar: (id: string) => pedir<void>(`/api/postulaciones/${id}`, { method: 'DELETE' }),
};
