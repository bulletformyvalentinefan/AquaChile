// Sesión y permisos por rol (RF01, seguridad básica).
import type { RequestHandler } from 'express';
import type { Rol } from '../catalogos.js';

// TODO: identificar al usuario de la petición (por ejemplo, un header
// `x-usuario-id` que envía el frontend tras el login) y guardarlo en `res.locals.usuario`.
export const cargarSesion: RequestHandler = (_req, _res, next) => {
  next();
};

// Restringe una ruta a ciertos roles. Mientras no exista login deja pasar todo;
// TODO: responder 401 sin sesión y 403 si el rol no está en `roles`.
export function exigirRol(...roles: Rol[]): RequestHandler {
  void roles;
  return (_req, _res, next) => {
    next();
  };
}
