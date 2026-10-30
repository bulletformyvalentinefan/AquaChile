import type { Usuario } from '../lib/types';
import { pedir } from './cliente';

export const apiAuth = {
  login: (correo: string) => pedir<Usuario>('/api/auth/login', { method: 'POST', body: JSON.stringify({ correo }) }),
};
