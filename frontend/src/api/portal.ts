import type { MiPostulacion } from '../lib/types';
import { pedir } from './cliente';

export const apiPortal = {
  crearAcceso: (postulacionId: string) =>
    pedir<{ token: string; expiraEn: string }>(`/api/postulaciones/${postulacionId}/acceso`, { method: 'POST' }),
  miPostulacion: (token: string) => pedir<MiPostulacion>(`/api/public/mi-postulacion/${encodeURIComponent(token)}`),
  pedirDerecho: (token: string, tipo: 'acceso' | 'rectificacion' | 'supresion', detalle: string) =>
    pedir(`/api/public/mi-postulacion/${encodeURIComponent(token)}/derechos`, {
      method: 'POST',
      body: JSON.stringify({ tipo, detalle }),
    }),
};
