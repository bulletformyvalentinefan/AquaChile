// Ruta del expediente consolidado del candidato.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { ServicioExpediente } from './expediente.service.js';

const idSchema = z.uuid();

export function rutasExpediente(servicio: ServicioExpediente): Router {
  const obtener: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Candidato');
    res.json(await servicio.obtener(id.data, (res.locals.usuario as Usuario).rol));
  };
  const r = Router();
  r.get('/:id/expediente', obtener);
  return r;
}
