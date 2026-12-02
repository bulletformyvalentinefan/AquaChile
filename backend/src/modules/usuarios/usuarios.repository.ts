// Usuarios ficticios con rol simulado. Se usan como responsables de solicitudes.
import type { Rol } from '../../catalogos.js';
import type { Consultar } from '../../db.js';

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
}

export interface UsuarioCredenciales extends Usuario {
  passwordHash: string | null;
}

export interface RepoUsuarios {
  listar(rol?: Rol): Promise<Usuario[]>;
  obtener(id: string): Promise<Usuario | null>;
  obtenerPorCorreo(correo: string): Promise<Usuario | null>;
  obtenerCredencialesPorCorreo(correo: string): Promise<UsuarioCredenciales | null>;
}

export function crearRepoUsuarios(consultar: Consultar): RepoUsuarios {
  return {
    listar: (rol) =>
      rol
        ? consultar<Usuario>('select id, nombre, correo, rol from usuarios where rol = $1 order by nombre', [rol])
        : consultar<Usuario>('select id, nombre, correo, rol from usuarios order by nombre'),

    async obtener(id) {
      const [fila] = await consultar<Usuario>('select id, nombre, correo, rol from usuarios where id = $1', [id]);
      return fila ?? null;
    },

    async obtenerPorCorreo(correo) {
      const [fila] = await consultar<Usuario>('select id, nombre, correo, rol from usuarios where correo = $1', [correo]);
      return fila ?? null;
    },

    async obtenerCredencialesPorCorreo(correo) {
      const [fila] = await consultar<UsuarioCredenciales>(
        'select id, nombre, correo, rol, password_hash as "passwordHash" from usuarios where correo = $1',
        [correo],
      );
      return fila ?? null;
    },
  };
}
