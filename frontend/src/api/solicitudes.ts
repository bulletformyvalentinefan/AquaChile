import type { ConfirmacionEntrevista, EstadoSolicitud, EtapaPlanner, EventoAuditoria, FiltrosSolicitud, NuevaSolicitud, ResultadoProceso, Solicitud } from '../lib/types';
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
  carga: () => pedir<{ id: string; nombre: string; correo: string; activas: number }[]>('/api/solicitudes/carga'),
  asignarMasivo: (ids: string[], datos: { responsableId?: string; rotacion?: boolean }) =>
    pedir<{ asignadas: { id: string; responsableId: string; responsableNombre: string }[]; errores: { id: string; error: string }[] }>(
      '/api/solicitudes/asignar',
      { method: 'PATCH', body: JSON.stringify({ ids, ...datos }) },
    ),
  obtener: (id: string) => pedir<Solicitud>(`/api/solicitudes/${id}`),
  eventos: (id: string) => pedir<EventoAuditoria[]>(`/api/solicitudes/${id}/eventos`),
  crear: (datos: NuevaSolicitud) => pedir<Solicitud>('/api/solicitudes', { method: 'POST', body: JSON.stringify(aCuerpo(datos)) }),
  actualizar: (id: string, cambios: Partial<Pick<Solicitud, 'cargo' | 'familia' | 'responsableId' | 'observaciones' | 'organizadorGoogleEventUrl' | 'organizadorGoogleEventId'>>) =>
    pedir<Solicitud>(`/api/solicitudes/${id}`, { method: 'PUT', body: JSON.stringify(cambios) }),
  cambiarEstado: (id: string, estado: EstadoSolicitud) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }),
  cerrar: (id: string, resultado: ResultadoProceso, motivo: string) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/cierre`, {
      method: 'PATCH',
      body: JSON.stringify({ resultado, motivo }),
    }),
  cerrarMasivo: (ids: string[], resultado: ResultadoProceso, motivo: string) =>
    pedir<{ cerradas: string[]; errores: { id: string; error: string }[] }>('/api/solicitudes/cierre', {
      method: 'PATCH',
      body: JSON.stringify({ ids, resultado, motivo }),
    }),
  moverPlanner: (id: string, etapa: EtapaPlanner, fechaEntrevista?: string | null) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/planner`, {
      method: 'PATCH',
      body: JSON.stringify({ etapa, ...(fechaEntrevista !== undefined ? { fechaEntrevista } : {}) }),
    }),
  registrarEntrevista: (
    id: string,
    datos: { fecha: string; hora: string; calendario: 'google' | 'local'; eventUrl?: string; eventId?: string },
  ) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/entrevista`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    }),
  marcarConfirmacion: (id: string, confirmacion: ConfirmacionEntrevista) =>
    pedir<Solicitud>(`/api/solicitudes/${id}/confirmacion`, {
      method: 'PATCH',
      body: JSON.stringify({ confirmacion }),
    }),
  contactar: (id: string, datos: { asunto: string; mensaje: string }) =>
    pedir<{ ok: boolean }>(`/api/solicitudes/${id}/contactar`, {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
};
