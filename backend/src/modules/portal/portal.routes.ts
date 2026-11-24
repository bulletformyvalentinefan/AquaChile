// Rutas públicas y de generación de acceso para el portal del candidato.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { exigirRol } from '../../middleware/sesion.js';
import { noEncontrado } from '../../errores.js';
import type { ServicioPortal } from './portal.service.js';

const idSchema = z.uuid();
const derechoSchema = z.object({
  tipo: z.enum(['acceso', 'rectificacion', 'supresion']),
  detalle: z.string().trim().max(1000).default(''),
});

export function rutasPortalPrivadas(servicio: ServicioPortal): Router {
  const crearAcceso: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Postulación');
    res.status(201).json(await servicio.crearAcceso(id.data));
  };
  const r = Router();
  r.post('/postulaciones/:id/acceso', exigirRol('admin', 'analista'), crearAcceso);
  return r;
}

export function rutasPortalPublicas(servicio: ServicioPortal): Router {
  const miPostulacion: RequestHandler = async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.json(await servicio.miPostulacion(String(req.params.token)));
  };
  const pedirDerecho: RequestHandler = async (req, res) => {
    const datos = derechoSchema.parse(req.body);
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.status(201).json(await servicio.pedirDerecho(String(req.params.token), datos.tipo, datos.detalle));
  };
  const r = Router();
  r.get('/:token', miPostulacion);
  r.post('/:token/derechos', pedirDerecho);
  return r;
}
