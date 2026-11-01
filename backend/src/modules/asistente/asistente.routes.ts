// Endpoints del asistente. El público no requiere sesión; el interno sí.
import { Router } from 'express';
import {
  limitadorAsistenteInterno,
  limitadorAsistentePublicoDia,
  limitadorAsistentePublicoMinuto,
} from '../../middleware/limitadores.js';
import { exigirSesion } from '../../middleware/sesion.js';
import { crearControladorAsistente } from './asistente.controller.js';
import type { ServicioAsistente } from './asistente.service.js';

export function rutasAsistente(servicio: ServicioAsistente): Router {
  const c = crearControladorAsistente(servicio);
  const r = Router();

  r.post('/publico/chat', limitadorAsistentePublicoMinuto, limitadorAsistentePublicoDia, c.publico);
  r.post('/chat', exigirSesion, limitadorAsistenteInterno, c.interno);

  return r;
}
