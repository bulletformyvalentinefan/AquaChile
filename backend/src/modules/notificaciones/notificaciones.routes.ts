// Endpoints internos de la cola de correos.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { exigirRol } from '../../middleware/sesion.js';
import { filtrosMensajeSchema } from './notificaciones.model.js';
import type { ServicioNotificaciones } from './notificaciones.service.js';

const idSchema = z.uuid();

export function rutasNotificaciones(servicio: ServicioNotificaciones): Router {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosMensajeSchema.parse(req.query)));
  };
  const reintentar: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) {
      res.status(404).json({ error: 'Mensaje no encontrado' });
      return;
    }
    await servicio.reintentar(id.data);
    res.status(202).json({ ok: true });
  };

  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), listar);
  r.post('/:id/reenviar', exigirRol('admin', 'analista'), reintentar);
  return r;
}
