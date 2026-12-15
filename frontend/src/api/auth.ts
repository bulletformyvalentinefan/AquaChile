import type { Usuario } from '../lib/types';
import { pedir } from './cliente';

export const apiAuth = {
  login: (correo: string, clave: string) =>
    pedir<Usuario>('/api/auth/login', { method: 'POST', body: JSON.stringify({ correo, clave }) }),
};
