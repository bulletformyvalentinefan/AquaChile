// Endpoint de /api/dashboard (RF10).
import { Router } from 'express';
import type { RepoDashboard } from './dashboard.repository.js';

export function rutasDashboard(repo: RepoDashboard): Router {
  const r = Router();
  r.get('/', async (_req, res) => {
    res.json(await repo.obtener());
  });
  return r;
}
