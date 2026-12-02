// Endpoints de /api/m365. La configuración es solo para admin.
import { Router } from 'express';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorM365 } from './m365.controller.js';
import type { ServicioM365 } from './m365.service.js';

export function rutasM365(servicio: ServicioM365): Router {
  const c = crearControladorM365(servicio);
  const r = Router();

  r.get('/estado', exigirRol('admin', 'analista'), c.estado);
  r.get('/planner/tareas', exigirRol('admin', 'analista', 'jefatura'), c.tareas);
  r.get('/planner/tablero', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.tablero);
  r.get('/archivos', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), c.archivos);
  r.get('/sharepoint/items', exigirRol('admin', 'analista', 'jefatura'), c.items);
  r.get('/reuniones', exigirRol('admin', 'analista', 'jefatura'), c.reuniones);
  r.post('/solicitudes/:id/sincronizar', exigirRol('admin', 'analista'), c.sincronizar);
  r.post('/solicitudes/:id/enviar-correo', exigirRol('admin', 'analista', 'evaluador'), c.enviarCorreo);
  r.post('/solicitudes/:id/agendar', exigirRol('admin', 'analista', 'evaluador'), c.agendar);
  r.post('/solicitudes/:id/generar-informe', exigirRol('admin', 'analista', 'evaluador'), c.generarInforme);
  r.post('/solicitudes/:id/transcripcion', exigirRol('admin', 'analista', 'evaluador'), c.procesarTranscripcion);
  r.post('/solicitudes/:id/generar-informe-ia', exigirRol('admin', 'analista', 'evaluador'), c.generarInformeIA);
  r.put('/workspace', exigirRol('admin'), c.guardar);
  r.post('/probar', exigirRol('admin'), c.probar);
  r.post('/equipo/sincronizar', exigirRol('admin'), c.sincronizarEquipo);

  return r;
}
