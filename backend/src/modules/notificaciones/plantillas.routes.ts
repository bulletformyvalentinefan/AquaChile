// Administración de plantillas de correo. Solo admin y analista.
import { Router } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import { exigirRol } from '../../middleware/sesion.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { ServicioPlantillas } from './plantillas.service.js';

const guardarSchema = z.object({
  asunto: z.string().trim().min(1, { error: 'Escribe el asunto' }).max(200, { error: 'Máximo 200 caracteres' }),
  cuerpo: z.string().trim().min(1, { error: 'Escribe el cuerpo' }).max(5000, { error: 'Máximo 5000 caracteres' }),
}).strict();

export function rutasPlantillas(servicio: ServicioPlantillas): Router {
  const r = Router();

  r.get('/', exigirRol('admin', 'analista'), async (_req, res) => {
    res.json(await servicio.listar());
  });

  r.put('/:clave', exigirRol('admin', 'analista'), async (req, res) => {
    const { asunto, cuerpo } = guardarSchema.parse(req.body);
    const clave = String(req.params.clave);
    const guardada = await servicio.guardar(
      clave,
      asunto,
      cuerpo,
      (res.locals.usuario as Usuario).id,
    );
    if (!guardada) throw noEncontrado('Plantilla');
    res.json(guardada);
  });

  r.delete('/:clave', exigirRol('admin', 'analista'), async (req, res) => {
    const eliminada = await servicio.eliminar(String(req.params.clave));
    if (!eliminada) throw noEncontrado('Plantilla');
    res.status(204).end();
  });

  return r;
}
