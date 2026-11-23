// Webhook público de Microsoft Graph para avisos de transcripciones.
import { Router, type RequestHandler } from 'express';
import type { NotificacionGraph } from './m365.model.js';
import type { ServicioSuscripcionesGraph } from './suscripciones.service.js';

export function rutasWebhooksGraph(servicio: ServicioSuscripcionesGraph): Router {
  const notificar: RequestHandler = async (req, res) => {
    const token = req.query.validationToken;
    if (typeof token === 'string') {
      res.type('text/plain').send(token);
      return;
    }

    const value = (req.body as { value?: NotificacionGraph[] } | undefined)?.value;
    if (!Array.isArray(value)) {
      res.status(400).json({ error: 'Notificación inválida' });
      return;
    }

    await servicio.procesarNotificacion(value);
    res.status(202).end();
  };

  const r = Router();
  r.post('/', notificar);
  return r;
}
