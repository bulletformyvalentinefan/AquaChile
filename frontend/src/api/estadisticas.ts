// Llamada a GET /api/estadisticas.
import type { Estadisticas } from '../lib/types';
import { pedir } from './cliente';

export const apiEstadisticas = {
  obtener: () => pedir<Estadisticas>('/api/estadisticas'),
};
