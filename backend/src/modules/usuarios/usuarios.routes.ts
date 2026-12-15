// Endpoints de /api/usuarios.
import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../../catalogos.js';
import { noEncontrado } from '../../errores.js';
import { exigirRol } from '../../middleware/sesion.js';
import type { RepoUsuarios } from './usuarios.repository.js';

const filtros = z.object({ rol: z.enum(ROLES).optional() });

export function rutasUsuarios(repo: RepoUsuarios): Router {
  const r = Router();
  // GET /api/usuarios?rol=evaluador → responsables posibles para una solicitud.
  r.get('/', async (req, res) => {
    res.json(await repo.listar(filtros.parse(req.query).rol));
  });
  // Procedimiento almacenado pkg_reclutamiento.desbloquear_usuario (solo admin).
  r.post('/:id/desbloquear', exigirRol('admin'), async (req, res) => {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Usuario');
    await repo.desbloquear(id.data);
    res.status(204).end();
  });
  return r;
}
