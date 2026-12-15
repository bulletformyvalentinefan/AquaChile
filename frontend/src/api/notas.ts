// CRUD de notas de seguimiento (MongoDB).
import { pedir, query } from './cliente';

export interface Nota {
  id: string;
  solicitudId: string;
  autorId: string;
  autorNombre: string;
  texto: string;
  etiquetas: string[];
  creadoEn: string;
  actualizadoEn: string;
}

export const apiNotas = {
  listar: (solicitudId: string) => pedir<Nota[]>(`/api/notas${query({ solicitudId })}`),
  crear: (d: { solicitudId: string; texto: string; etiquetas: string[] }) => pedir<Nota>('/api/notas', { method: 'POST', body: JSON.stringify(d) }),
  actualizar: (id: string, d: { texto?: string; etiquetas?: string[] }) => pedir<Nota>(`/api/notas/${id}`, { method: 'PUT', body: JSON.stringify(d) }),
  eliminar: (id: string) => pedir<null>(`/api/notas/${id}`, { method: 'DELETE' }),
};
