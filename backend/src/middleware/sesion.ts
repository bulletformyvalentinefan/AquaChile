// Sesión y permisos por rol. En producción solo acepta el token firmado;
// x-usuario-id queda como atajo de desarrollo/tests.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import type { Rol } from '../catalogos.js';
import { verificarToken } from '../modules/auth/sesion.js';
import type { RepoUsuarios, Usuario } from '../modules/usuarios/usuarios.repository.js';

const idSchema = z.uuid();

// Identifica al usuario por Authorization: Bearer <token>. No bloquea:
// las rutas públicas como /api/salud deben seguir respondiendo sin sesión.
export function cargarSesion(usuarios: RepoUsuarios): RequestHandler {
  return async (req, res, next) => {
    try {
      const autorizacion = req.get('authorization') ?? '';
      const token = autorizacion.startsWith('Bearer ') ? autorizacion.slice(7).trim() : '';
      const id = token ? verificarToken(token) : null;
      if (id) {
        const usuario = await usuarios.obtener(id);
        if (usuario) res.locals.usuario = usuario;
        next();
        return;
      }

      // Compatibilidad con tests y scripts locales; nunca en producción.
      if (!config.esProduccion) {
        const heredado = req.get('x-usuario-id');
        if (heredado && idSchema.safeParse(heredado).success) {
          const usuario = await usuarios.obtener(heredado);
          if (usuario) res.locals.usuario = usuario;
        }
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
