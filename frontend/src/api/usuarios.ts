import type { Rol, Usuario } from '../lib/types';
import { pedir, query } from './cliente';

export const apiUsuarios = {
  listar: (rol?: Rol) => pedir<Usuario[]>(`/api/usuarios${query({ rol })}`),
};
