import type { EstadoPostulacion, NuevaPostulacion, Postulacion, RespuestaPostulacion } from '../lib/types';
import { pedir, query } from './cliente';
import { normalizarTelefono } from '../lib/validaciones';

function aCuerpo(d: NuevaPostulacion, website = '') {
  return {
    nombre: d.nombre.trim(),
    correo: d.correo.trim().toLowerCase(),
    telefono: normalizarTelefono(d.telefono),
    cargo: d.cargo.trim(),
    familia: d.familia,
    requisicionId: d.requisicionId,
    mensaje: d.mensaje.trim(),
    cvUrl: d.cvUrl.trim() || undefined,
    consentimiento: d.consentimiento,
    website,
  };
}

export const apiPostulaciones = {
  crear: (datos: NuevaPostulacion, website = '') =>
    pedir<RespuestaPostulacion>('/api/public/postulaciones', { method: 'POST', body: JSON.stringify(aCuerpo(datos, website)) }),
  listar: (estado?: EstadoPostulacion, paginacion: { limit?: number; offset?: number } = {}) =>
    pedir<Postulacion[]>(`/api/postulaciones${query({ estado, ...paginacion })}`),
  aceptar: (id: string) => pedir<Postulacion>(`/api/postulaciones/${id}/aceptar`, { method: 'PATCH' }),
  rechazar: (id: string, motivo?: string) =>
    pedir<Postulacion>(`/api/postulaciones/${id}/rechazar`, {
      method: 'PATCH',
      body: JSON.stringify({ motivo }),
    }),
};
