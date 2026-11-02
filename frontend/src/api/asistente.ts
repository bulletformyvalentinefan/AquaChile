import type { ContextoAsistente, MensajeAsistente, RespuestaAsistente } from '../lib/tiposAsistente';
import { pedir } from './cliente';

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
};
