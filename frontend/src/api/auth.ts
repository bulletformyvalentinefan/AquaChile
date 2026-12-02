import type { Usuario } from '../lib/types';
import { pedir } from './cliente';

export interface RespuestaLogin {
  usuario: Usuario;
  token: string;
}

export const apiAuth = {
  login: (correo: string, password: string) =>
    pedir<RespuestaLogin>('/api/auth/login', { method: 'POST', body: JSON.stringify({ correo, password }) }),
};
