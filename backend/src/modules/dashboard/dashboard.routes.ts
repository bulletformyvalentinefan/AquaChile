// Endpoint de /api/dashboard (RF10), con alcance según el rol.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { RepoDashboard } from './dashboard.repository.js';

export function rutasDashboard(repo: RepoDashboard): Router {
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), async (_req, res) => {
    res.json(await repo.obtener(res.locals.usuario as Usuario));
  });
  return r;
}
