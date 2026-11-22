import type { ProcesoSharePoint } from '../lib/types';
import { pedir } from './cliente';

export const apiProcesos = {
  listar: () => pedir<ProcesoSharePoint[]>('/api/procesos'),
  obtener: (itemId: string) => pedir<ProcesoSharePoint>(`/api/procesos/${encodeURIComponent(itemId)}`),
  importar: () => pedir<{ creados: number; total: number }>('/api/procesos/importar', { method: 'POST' }),
};
