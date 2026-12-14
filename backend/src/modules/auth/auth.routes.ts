// Endpoints de /api/auth: acceso con correo y contraseña.
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../errores.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';
import { hashPassword, verificarPassword } from './password.js';
import { firmarToken } from './sesion.js';

// Un correo inexistente debe tardar lo mismo que uno existente: se valida
// contra un hash ficticio para no filtrar la existencia de la cuenta.
let hashFicticio: Promise<string> | null = null;
function hashDummy(): Promise<string> {
  return (hashFicticio ??= hashPassword('contraseña-ficticia'));
}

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
    const hash = credenciales?.passwordHash ?? (await hashDummy());
    const valida = await verificarPassword(password, hash);
    if (!credenciales || !valida) {
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    const { passwordHash: _passwordHash, ...usuario } = credenciales;
    // La respuesta incluye un token: no debe quedar en cachés intermedias.
    res.set('Cache-Control', 'no-store');
    res.json({ usuario, token: firmarToken(usuario.id) });
  });

  return r;
}
