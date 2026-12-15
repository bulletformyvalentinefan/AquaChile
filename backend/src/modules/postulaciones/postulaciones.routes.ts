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
  r.get('/', c.listar);
  r.post('/procesar-lote', exigirRol('admin', 'analista'), c.procesarLote);
  r.patch('/:id/aceptar', exigirRol('admin', 'analista'), c.aceptar);
  r.patch('/:id/rechazar', exigirRol('admin', 'analista'), c.rechazar);
  return r;
}
