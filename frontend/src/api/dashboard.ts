// Llamada a GET /api/dashboard (RF10).
import type { PanelDashboard } from '../lib/types';
import { pedir } from './cliente';

export const apiDashboard = {
  obtener: () => pedir<PanelDashboard>('/api/dashboard'),
};
