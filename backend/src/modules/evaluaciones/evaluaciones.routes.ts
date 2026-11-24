// Endpoints de /api/evaluaciones (RF09).
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorEvaluaciones } from './evaluaciones.controller.js';
import type { ServicioEvaluaciones } from './evaluaciones.service.js';

export function rutasEvaluaciones(servicio: ServicioEvaluaciones): Router {
  const c = crearControladorEvaluaciones(servicio);
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.listar);
  r.get('/:id', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.obtener);
  r.post('/', exigirRol('admin', 'evaluador'), c.crear);
  r.put('/:id', exigirRol('admin', 'evaluador'), c.actualizar);
  return r;
}
