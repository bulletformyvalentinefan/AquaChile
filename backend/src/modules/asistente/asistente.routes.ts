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

const ROLES = ['admin', 'analista', 'evaluador', 'jefatura'] as const;

export function rutasAsistente(servicio: ServicioAsistente): Router {
  const c = crearControladorAsistente(servicio);
  const r = Router();

  r.post('/publico/chat', limitadorAsistentePublicoMinuto, limitadorAsistentePublicoDia, c.publico);
  r.post('/chat', exigirRol(...ROLES), limitadorAsistenteInterno, c.interno);

  r.get('/identidad', exigirRol(...ROLES), c.identidad);
  r.get('/conversaciones', exigirRol(...ROLES), c.listarConversaciones);
  r.post('/conversaciones', exigirRol(...ROLES), c.crearConversacion);
  r.get('/contexto', exigirRol(...ROLES), c.previsualizarConversacion);
  r.get('/conversaciones/:id', exigirRol(...ROLES), c.obtenerConversacion);
  r.patch('/conversaciones/:id', exigirRol(...ROLES), c.renombrar);
  r.patch('/conversaciones/:id/contexto', exigirRol(...ROLES), c.cambiarContexto);
  r.post('/conversaciones/:id/mensajes', exigirRol(...ROLES), limitadorAsistenteInterno, c.enviarMensaje);
  r.post('/conversaciones/:id/acciones/:accionId/confirmar', exigirRol(...ROLES), limitadorAsistenteInterno, c.confirmarAccion);
  r.post('/conversaciones/:id/acciones/:accionId/cancelar', exigirRol(...ROLES), limitadorAsistenteInterno, c.cancelarAccion);
  r.delete('/conversaciones/:id', exigirRol(...ROLES), c.eliminar);

  return r;
}
