import type { Expediente } from '../lib/types';
import { pedir } from './cliente';

export const apiExpediente = {
  obtener: (candidatoId: string) => pedir<Expediente>(`/api/candidatos/${candidatoId}/expediente`),
};
