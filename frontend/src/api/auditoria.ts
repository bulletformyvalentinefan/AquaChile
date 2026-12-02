// Eventos de auditoría globales: quién hizo qué y cuándo.
import type { EventoAuditoria } from '../lib/types';
import { pedir, query } from './cliente';

export interface FiltrosAuditoria {
  actor?: string;
  entidad?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
  limit?: number;
  offset?: number;
}

export const apiAuditoria = {
  listar: (filtros: FiltrosAuditoria) => pedir<EventoAuditoria[]>(`/api/auditoria${query(filtros)}`),
};
