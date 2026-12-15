// Endpoints CRUD de /api/notas (MongoDB).
import { Router } from 'express';
import { z } from 'zod';
import { HttpError, noEncontrado } from '../../errores.js';
import { exigirRol } from '../../middleware/sesion.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import { actualizarNotaSchema, crearNotaSchema } from './notas.model.js';
import type { RepoNotas } from './notas.repository.js';

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);
const leerId = (valor: unknown) => {
  const r = idSchema.safeParse(valor);
  if (!r.success) throw noEncontrado('Nota');
  return r.data;
};

export function rutasNotas(repo: RepoNotas): Router {
  const r = Router();
  const escribir = exigirRol('admin', 'analista', 'evaluador');

  r.get('/', async (req, res) => {
    const { solicitudId } = z.object({ solicitudId: z.uuid() }).parse(req.query);
    res.json(await repo.listar(solicitudId));
  });

  r.post('/', escribir, async (req, res) => {
    const usuario = res.locals.usuario as Usuario;
    const d = crearNotaSchema.parse(req.body);
    res.status(201).json(await repo.crear({ ...d, autorId: usuario.id, autorNombre: usuario.nombre }));
  });

  r.put('/:id', escribir, async (req, res) => {
    const id = leerId(req.params.id);
    const nota = await repo.obtener(id);
    if (!nota) throw noEncontrado('Nota');
    const usuario = res.locals.usuario as Usuario;
    if (usuario.rol !== 'admin' && nota.autorId !== usuario.id) throw new HttpError(403, 'Solo el autor puede editar su nota');
    res.json(await repo.actualizar(id, actualizarNotaSchema.parse(req.body)));
  });

  r.delete('/:id', escribir, async (req, res) => {
    const id = leerId(req.params.id);
    const nota = await repo.obtener(id);
    if (!nota) throw noEncontrado('Nota');
    const usuario = res.locals.usuario as Usuario;
    if (usuario.rol !== 'admin' && nota.autorId !== usuario.id) throw new HttpError(403, 'Solo el autor puede eliminar su nota');
    await repo.eliminar(id);
    res.status(204).end();
  });

  return r;
}
