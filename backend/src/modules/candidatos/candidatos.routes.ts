// Endpoints de /api/candidatos.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorCandidatos } from './candidatos.controller.js';
import type { ServicioCandidatos } from './candidatos.service.js';

export function rutasCandidatos(servicio: ServicioCandidatos): Router {
  const c = crearControladorCandidatos(servicio);
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.listar);
  r.get('/:id', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.obtener);
  r.post('/', exigirRol('admin', 'analista'), c.crear);
  r.put('/:id', exigirRol('admin', 'analista'), c.actualizar);
  r.delete('/:id', exigirRol('admin'), c.eliminar);
  return r;
}
