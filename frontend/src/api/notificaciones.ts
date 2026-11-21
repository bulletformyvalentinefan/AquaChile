import type { Mensaje } from '../lib/types';
import { pedir, query } from './cliente';

export const apiNotificaciones = {
  listar: (filtros: { solicitudId?: string; candidatoId?: string } = {}) =>
    pedir<Mensaje[]>(`/api/notificaciones${query(filtros)}`),
  reenviar: (id: string) => pedir<{ ok: boolean }>(`/api/notificaciones/${id}/reenviar`, { method: 'POST' }),
};
