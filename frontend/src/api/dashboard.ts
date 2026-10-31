// Llamada a GET /api/dashboard (RF10).
import type { IndicadoresDashboard } from '../lib/types';
import { pedir } from './cliente';

export const apiDashboard = {
  obtener: () => pedir<IndicadoresDashboard>('/api/dashboard'),
};
