// Rutas públicas y de revisión de postulaciones.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorPostulaciones } from './postulaciones.controller.js';
import type { ServicioPostulaciones } from './postulaciones.service.js';

export function rutasPublicasPostulaciones(servicio: ServicioPostulaciones): Router {
  const c = crearControladorPostulaciones(servicio);
  const r = Router();
  r.post('/', c.crear);
  return r;
}

export function rutasPostulaciones(servicio: ServicioPostulaciones): Router {
  const c = crearControladorPostulaciones(servicio);
  const r = Router();
  r.get('/', exigirRol('admin', 'analista', 'jefatura'), c.listar);
  r.patch('/:id/aceptar', exigirRol('admin', 'analista'), c.aceptar);
  r.patch('/:id/rechazar', exigirRol('admin', 'analista'), c.rechazar);
  r.delete('/:id', exigirRol('admin'), c.eliminar);
  return r;
}
