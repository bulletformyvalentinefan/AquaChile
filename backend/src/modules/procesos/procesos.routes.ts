// Endpoints de procesos respaldados por la lista de SharePoint.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import type { ServicioProcesos } from './procesos.service.js';

export function rutasProcesos(servicio: ServicioProcesos): Router {
  const listar: RequestHandler = async (_req, res) => {
    res.json(await servicio.listar());
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtener(String(req.params.itemId)));
  };
  const importar: RequestHandler = async (_req, res) => {
    res.json(await servicio.importar());
  };

  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), listar);
  r.get('/:itemId', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), obtener);
  r.post('/importar', exigirRol('admin'), importar);
  return r;
}
