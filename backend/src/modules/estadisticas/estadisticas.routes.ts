// Endpoint de /api/estadisticas.
import { Router } from 'express';
import type { RepoEstadisticas } from './estadisticas.repository.js';

export function rutasEstadisticas(repo: RepoEstadisticas): Router {
  const r = Router();
  r.get('/', async (_req, res) => {
    res.json(await repo.obtener());
  });
  return r;
}
