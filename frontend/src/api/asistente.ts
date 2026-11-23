import type {
  AccionAsistente,
  ContextoAsistente,
  ContextoConversacionTipo,
  Conversacion,
  ConversacionDetalle,
  ConversacionPreview,
  IdentidadAsistente,
  MensajeAsistente,
  MensajeConversacion,
  RespuestaAccion,
  RespuestaAsistente,
  RespuestaMensaje,
} from '../lib/tiposAsistente';
import { pedir, query } from './cliente';

function historialApi(mensajes: MensajeAsistente[]) {
  return mensajes.slice(-12).map(({ rol, texto }) => ({ rol, texto }));
}

export const apiAsistente = {
  interno: (mensaje: string, historial: MensajeAsistente[], contexto: ContextoAsistente) =>
    pedir<RespuestaAsistente>('/api/asistente/chat', {
      method: 'POST',
      body: JSON.stringify({
        mensaje,
        historial: historialApi(historial),
        ...(contexto.solicitudId ? { solicitudId: contexto.solicitudId } : {}),
        ...(contexto.candidatoId ? { candidatoId: contexto.candidatoId } : {}),
      }),
    }),

  publico: (mensaje: string, historial: MensajeAsistente[]) =>
    pedir<RespuestaAsistente>('/api/asistente/publico/chat', {
      method: 'POST',
      body: JSON.stringify({ mensaje, historial: historialApi(historial) }),
    }),

  identidad: () => pedir<IdentidadAsistente>('/api/asistente/identidad'),

  conversaciones: () => pedir<Conversacion[]>('/api/asistente/conversaciones'),

  abrirConversacion: (contexto: {
    solicitudId?: string;
    candidatoId?: string;
    tipo?: ContextoConversacionTipo;
    nueva?: boolean;
  }) =>
    pedir<ConversacionDetalle>('/api/asistente/conversaciones', {
      method: 'POST',
      body: JSON.stringify(contexto),
    }),

  // Contexto sin crear la conversación: se crea recién con el primer mensaje.
  previsualizarConversacion: (contexto: { solicitudId?: string; candidatoId?: string }) =>
    pedir<ConversacionPreview>(`/api/asistente/contexto${query(contexto)}`),

  obtenerConversacion: (id: string) =>
    pedir<ConversacionDetalle>(`/api/asistente/conversaciones/${id}`),

  enviarMensaje: (id: string, mensaje: string) =>
    pedir<RespuestaMensaje>(`/api/asistente/conversaciones/${id}/mensajes`, {
      method: 'POST',
      body: JSON.stringify({ mensaje }),
    }),

  confirmarAccion: (conversacionId: string, accionId: string) =>
    pedir<RespuestaAccion>(
      `/api/asistente/conversaciones/${conversacionId}/acciones/${accionId}/confirmar`,
      { method: 'POST' },
    ),

  cancelarAccion: (conversacionId: string, accionId: string) =>
    pedir<{ accion: AccionAsistente; mensajeAsistente: MensajeConversacion | null }>(
      `/api/asistente/conversaciones/${conversacionId}/acciones/${accionId}/cancelar`,
      { method: 'POST' },
    ),

  cambiarContexto: (conversacionId: string, contexto: { tipo: ContextoConversacionTipo; id?: string }) =>
    pedir<ConversacionDetalle>(`/api/asistente/conversaciones/${conversacionId}/contexto`, {
      method: 'PATCH',
      body: JSON.stringify(contexto),
    }),

  renombrarConversacion: (id: string, titulo: string) =>
    pedir<Conversacion>(`/api/asistente/conversaciones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ titulo }),
    }),

  eliminarConversacion: (id: string) =>
    pedir<void>(`/api/asistente/conversaciones/${id}`, { method: 'DELETE' }),
};
