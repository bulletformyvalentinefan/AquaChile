// Endpoints del asistente. El público no requiere sesión; el interno sí.
import { Router } from 'express';
import {
  limitadorAsistenteInterno,
  limitadorAsistentePublicoDia,
  limitadorAsistentePublicoMinuto,
} from '../../middleware/limitadores.js';
import { exigirRol } from '../../middleware/sesion.js';
import { crearControladorAsistente } from './asistente.controller.js';
import type { ServicioAsistente } from './asistente.service.js';

export function rutasAsistente(servicio: ServicioAsistente): Router {
  const c = crearControladorAsistente(servicio);
  const r = Router();

  r.post('/publico/chat', limitadorAsistentePublicoMinuto, limitadorAsistentePublicoDia, c.publico);
  r.post('/chat', exigirRol('admin', 'analista'), limitadorAsistenteInterno, c.interno);

  r.get('/identidad', exigirRol('admin', 'analista'), c.identidad);
  r.get('/conversaciones', exigirRol('admin', 'analista'), c.listarConversaciones);
  r.post('/conversaciones', exigirRol('admin', 'analista'), c.crearConversacion);
  r.get('/contexto', exigirRol('admin', 'analista'), c.previsualizarConversacion);
  r.get('/conversaciones/:id', exigirRol('admin', 'analista'), c.obtenerConversacion);
  r.patch('/conversaciones/:id', exigirRol('admin', 'analista'), c.renombrar);
  r.patch('/conversaciones/:id/contexto', exigirRol('admin', 'analista'), c.cambiarContexto);
  r.post('/conversaciones/:id/mensajes', exigirRol('admin', 'analista'), limitadorAsistenteInterno, c.enviarMensaje);
  r.post('/conversaciones/:id/acciones/:accionId/confirmar', exigirRol('admin', 'analista'), limitadorAsistenteInterno, c.confirmarAccion);
  r.post('/conversaciones/:id/acciones/:accionId/cancelar', exigirRol('admin', 'analista'), limitadorAsistenteInterno, c.cancelarAccion);
  r.delete('/conversaciones/:id', exigirRol('admin', 'analista'), c.eliminar);

  return r;
}
