import type { Candidato } from '../lib/types';
import { pedir } from './cliente';

export const apiCandidatos = {
  listar: () => pedir<Candidato[]>('/api/candidatos'),
  // TODO: obtener(id), crear(datos) y actualizar(id, datos) contra /api/candidatos.
};
