// Usuarios ficticios con rol simulado. Se usan como responsables de solicitudes.
import type { Rol } from '../../catalogos.js';
import type { Consultar } from '../../db.js';
import { HttpError } from '../../errores.js';

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
}

export type EstadoLogin = 'ok' | 'clave_incorrecta' | 'bloqueado' | 'inexistente';

export interface ResultadoLogin {
  estado: EstadoLogin;
  usuario: Usuario | null;
  intentosRestantes: number;
}

export interface RepoUsuarios {
  /** Llama a pkg_reclutamiento.iniciar_sesion (cuenta intentos y el trigger bloquea). */
  iniciarSesion(correo: string, clave: string): Promise<ResultadoLogin>;
  /** Llama al procedimiento pkg_reclutamiento.desbloquear_usuario. */
  desbloquear(id: string): Promise<void>;
  listar(rol?: Rol): Promise<Usuario[]>;
  obtener(id: string): Promise<Usuario | null>;
  obtenerPorCorreo(correo: string): Promise<Usuario | null>;
}

export function crearRepoUsuarios(consultar: Consultar): RepoUsuarios {
  return {
    async iniciarSesion(correo, clave) {
      const [f] = await consultar<{
        estado: EstadoLogin; id: string | null; nombre: string | null; correo: string | null; rol: Rol | null; restantes: number;
      }>(
        `select r_estado as estado, r_id as id, r_nombre as nombre, r_correo as correo, r_rol as rol,
                r_intentos_restantes as restantes
           from pkg_reclutamiento.iniciar_sesion($1, $2)`,
        [correo, clave],
      );
      const usuario = f.estado === 'ok' ? { id: f.id!, nombre: f.nombre!, correo: f.correo!, rol: f.rol! } : null;
      return { estado: f.estado, usuario, intentosRestantes: f.restantes };
    },

    async desbloquear(id) {
      try {
        await consultar('call pkg_reclutamiento.desbloquear_usuario($1)', [id]);
      } catch (error) {
        // AQ004: excepción definida por el usuario en el procedimiento.
        if ((error as { code?: string }).code === 'AQ004') throw new HttpError(404, 'Usuario no encontrado');
        throw error;
      }
    },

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
  };
}
