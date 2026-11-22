// Endpoint de /api/estadisticas.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import type { RepoEstadisticas } from './estadisticas.repository.js';

export function rutasEstadisticas(repo: RepoEstadisticas): Router {
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'jefatura'), async (_req, res) => {
    res.json(await repo.obtener());
  });
  return r;
}
