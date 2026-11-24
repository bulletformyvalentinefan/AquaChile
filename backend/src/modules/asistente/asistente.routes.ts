// Endpoints del asistente. El público no requiere sesión; el interno sí.
import { Router } from 'express';
import {
  limitadorAsistenteInterno,
  limitadorAsistenteInternoDia,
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
  const roles = ['admin', 'analista', 'evaluador', 'jefatura'] as const;
  r.post('/chat', exigirRol(...roles), limitadorAsistenteInterno, limitadorAsistenteInternoDia, c.interno);

  r.get('/identidad', exigirRol(...roles), c.identidad);
  r.get('/conversaciones', exigirRol(...roles), c.listarConversaciones);
  r.post('/conversaciones', exigirRol(...roles), c.crearConversacion);
  r.get('/contexto', exigirRol(...roles), c.previsualizarConversacion);
  r.get('/conversaciones/:id', exigirRol(...roles), c.obtenerConversacion);
  r.patch('/conversaciones/:id', exigirRol(...roles), c.renombrar);
  r.patch('/conversaciones/:id/contexto', exigirRol(...roles), c.cambiarContexto);
  r.post('/conversaciones/:id/mensajes', exigirRol(...roles), limitadorAsistenteInterno, limitadorAsistenteInternoDia, c.enviarMensaje);
  r.post('/conversaciones/:id/acciones/:accionId/confirmar', exigirRol(...roles), limitadorAsistenteInterno, limitadorAsistenteInternoDia, c.confirmarAccion);
  r.post('/conversaciones/:id/acciones/:accionId/cancelar', exigirRol(...roles), limitadorAsistenteInterno, limitadorAsistenteInternoDia, c.cancelarAccion);
  r.delete('/conversaciones/:id', exigirRol(...roles), c.eliminar);

  return r;
}
