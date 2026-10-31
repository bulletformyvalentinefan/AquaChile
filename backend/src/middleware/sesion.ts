// Sesión y permisos por rol (RF01, seguridad básica).
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { Rol } from '../catalogos.js';
import type { RepoUsuarios, Usuario } from '../modules/usuarios/usuarios.repository.js';

const idSchema = z.uuid();

// Identifica al usuario que envía el frontend en `x-usuario-id`. No bloquea:
// las rutas públicas como /api/salud deben seguir respondiendo sin sesión.
export function cargarSesion(usuarios: RepoUsuarios): RequestHandler {
  return async (req, res, next) => {
    try {
      const id = req.get('x-usuario-id');
      if (id && idSchema.safeParse(id).success) {
        const usuario = await usuarios.obtener(id);
        if (usuario) res.locals.usuario = usuario;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

// Restringe una ruta a una sesión válida y, si se indican roles, a uno de ellos.
export function exigirRol(...roles: Rol[]): RequestHandler {
  return (_req, res, next) => {
    const usuario = res.locals.usuario as Usuario | undefined;
    if (!usuario) {
      res.status(401).json({ error: 'Inicia sesión para continuar' });
      return;
    }
    if (roles.length > 0 && !roles.includes(usuario.rol)) {
      res.status(403).json({ error: 'No tienes permisos para esta acción' });
      return;
    }
    next();
  };
}

// Atajo para exigir sesión sin restringir el rol.
export const exigirSesion = exigirRol();
