// Endpoints de /api/auth (RF01: ingreso simple con usuarios ficticios).
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../errores.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';

const loginSchema = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Ingresa un correo válido' })),
});

export function rutasAuth(usuarios: RepoUsuarios): Router {
  const r = Router();

  // Login simulado: el correo identifica a un usuario ficticio y su rol.
  r.post('/login', async (req, res) => {
    const { correo } = loginSchema.parse(req.body);
    const usuario = await usuarios.obtenerPorCorreo(correo);
    if (!usuario) throw new HttpError(401, 'No existe un usuario con ese correo');
    res.json(usuario);
  });

  return r;
}
