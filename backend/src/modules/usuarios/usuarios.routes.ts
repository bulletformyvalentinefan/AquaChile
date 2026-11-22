// Endpoints de /api/usuarios.
import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../../catalogos.js';
import { exigirRol } from '../../middleware/sesion.js';
import type { RepoUsuarios } from './usuarios.repository.js';

const filtros = z.object({ rol: z.enum(ROLES).optional() });

export function rutasUsuarios(repo: RepoUsuarios): Router {
  const r = Router();
  // GET /api/usuarios?rol=evaluador → responsables posibles para una solicitud.
  r.get('/', exigirRol('admin', 'analista'), async (req, res) => {
    res.json(await repo.listar(filtros.parse(req.query).rol));
  });
  return r;
}
