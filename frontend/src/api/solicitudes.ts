import type { EstadoSolicitud, FiltrosSolicitud, NuevaSolicitud, Solicitud } from '../lib/types';
import { pedir, query } from './cliente';

// Convierte el formulario al formato de la API (vacíos → null/omitidos).
function aCuerpo(d: NuevaSolicitud) {
  return {
    candidatoId: d.candidatoId,
    cargo: d.cargo.trim(),
    familia: d.familia,
    fechaSolicitud: d.fechaSolicitud || undefined,
    responsableId: d.responsableId || null,
    observaciones: d.observaciones.trim(),
  };
}

export const apiSolicitudes = {
  listar: (filtros: FiltrosSolicitud = {}) => pedir<Solicitud[]>(`/api/solicitudes${query(filtros)}`),
  obtener: (id: string) => pedir<Solicitud>(`/api/solicitudes/${id}`),
  crear: (datos: NuevaSolicitud) => pedir<Solicitud>('/api/solicitudes', { method: 'POST', body: JSON.stringify(aCuerpo(datos)) }),
  actualizar: (id: string, cambios: Partial<Pick<Solicitud, 'cargo' | 'familia' | 'responsableId' | 'observaciones'>>) =>
    pedir<Solicitud>(`/api/solicitudes/${id}`, { method: 'PUT', body: JSON.stringify(cambios) }),
  cambiarEstado: (id: string, estado: EstadoSolicitud) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }),
};
