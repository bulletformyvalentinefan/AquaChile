import type { MensajeAsistente, RespuestaAsistente } from '../lib/tiposAsistente';
import { pedir } from './cliente';

function historialApi(mensajes: MensajeAsistente[]) {
  return mensajes.map(({ rol, texto }) => ({ rol, texto }));
}

export const apiAsistente = {
  interno: (mensaje: string, historial: MensajeAsistente[], solicitudId?: string) =>
    pedir<RespuestaAsistente>('/api/asistente/chat', {
      method: 'POST',
      body: JSON.stringify({
        mensaje,
        historial: historialApi(historial),
        ...(solicitudId ? { solicitudId } : {}),
      }),
    }),

  publico: (mensaje: string, historial: MensajeAsistente[]) =>
    pedir<RespuestaAsistente>('/api/asistente/publico/chat', {
      method: 'POST',
      body: JSON.stringify({ mensaje, historial: historialApi(historial) }),
    }),
};
