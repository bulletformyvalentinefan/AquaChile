// Endpoints de /api/auth: acceso con correo y contraseña.
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../errores.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';
import { verificarPassword } from './password.js';
import { firmarToken } from './sesion.js';

const loginSchema = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Ingresa un correo válido' })),
  password: z.string().min(1, { error: 'Ingresa tu contraseña' }),
});

export function rutasAuth(usuarios: RepoUsuarios): Router {
  const r = Router();

  r.post('/login', async (req, res) => {
    const { correo, password } = loginSchema.parse(req.body);
    const credenciales = await usuarios.obtenerCredencialesPorCorreo(correo);
    if (!credenciales || !(await verificarPassword(password, credenciales.passwordHash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    const { passwordHash: _passwordHash, ...usuario } = credenciales;
    // La respuesta incluye un token: no debe quedar en cachés intermedias.
    res.set('Cache-Control', 'no-store');
    res.json({ usuario, token: firmarToken(usuario.id) });
  });

  return r;
}
