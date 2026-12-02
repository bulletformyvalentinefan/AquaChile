// Endpoints de /api/solicitudes.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorSolicitudes } from './solicitudes.controller.js';
import type { ServicioSolicitudes } from './solicitudes.service.js';

export function rutasSolicitudes(servicio: ServicioSolicitudes): Router {
  const c = crearControladorSolicitudes(servicio);
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.listar);
  r.get('/carga', exigirRol('admin', 'analista'), c.carga);
  r.get('/:id', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.obtener);
  r.get('/:id/eventos', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.eventos);
  r.post('/', exigirRol('admin', 'analista'), c.crear);
  r.put('/:id', exigirRol('admin', 'analista'), c.actualizar);
  r.patch('/asignar', exigirRol('admin', 'analista'), c.asignarMasivo);
  r.patch('/cierre', exigirRol('admin', 'analista'), c.cerrarMasivo);
  r.patch('/:id/cierre', exigirRol('admin', 'analista'), c.cerrar);
  r.patch('/:id/estado', exigirRol('admin', 'evaluador'), c.cambiarEstado);
  r.patch('/:id/planner', exigirRol('admin', 'analista', 'evaluador'), c.moverPlanner);
  r.patch('/:id/entrevista', exigirRol('admin', 'analista', 'evaluador'), c.registrarEntrevista);
  r.delete('/:id/entrevista', exigirRol('admin', 'analista', 'evaluador'), c.cancelarEntrevista);
  r.post('/:id/solicitar-datos', exigirRol('admin', 'analista'), c.solicitarInformacion);
  r.post('/:id/contactar', exigirRol('admin', 'analista'), c.contactar);
  r.patch('/:id/confirmacion', exigirRol('admin', 'analista', 'evaluador'), c.marcarConfirmacion);
  return r;
}
