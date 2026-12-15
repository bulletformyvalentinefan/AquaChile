// Endpoints de /api/auth (RF01: ingreso con usuarios ficticios y bloqueo por intentos).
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
  clave: z.string().min(1, 'Ingresa tu clave').max(100),
});

export function rutasAuth(usuarios: RepoUsuarios): Router {
  const r = Router();

  // Login simulado: el correo identifica a un usuario ficticio y su rol.
  r.post('/login', async (req, res) => {
    const { correo, clave } = loginSchema.parse(req.body);
    // La función PL/pgSQL cuenta los intentos; el trigger bloquea al tercero.
    const r = await usuarios.iniciarSesion(correo, clave);
    if (r.estado === 'ok' && r.usuario) {
      res.json(r.usuario);
      return;
    }
    if (r.estado === 'bloqueado') {
      throw new HttpError(423, 'Cuenta bloqueada por 3 intentos fallidos. Pide a un administrador que la desbloquee.');
    }
    if (r.estado === 'clave_incorrecta') {
      throw new HttpError(401, `Clave incorrecta. Te quedan ${r.intentosRestantes} intento(s).`);
    }
    throw new HttpError(401, 'Correo o clave incorrectos');
  });

  return r;
}
