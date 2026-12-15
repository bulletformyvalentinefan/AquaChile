// Endpoints de /api/reportes.
import { Router } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { RepoReportes } from './reportes.repository.js';

export function rutasReportes(repo: RepoReportes): Router {
  const r = Router();
  r.get('/familias', async (_req, res) => {
    res.json(await repo.porFamilia());
  });
  r.get('/candidatos/:id/puntaje', async (req, res) => {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Candidato');
    res.json({ candidatoId: id.data, puntaje: await repo.puntaje(id.data) });
  });
  return r;
}
