import type { RequestHandler } from 'express';
import { chatInternoSchema, chatPublicoSchema } from './asistente.model.js';
import type { ServicioAsistente } from './asistente.service.js';

export function crearControladorAsistente(servicio: ServicioAsistente) {
  const interno: RequestHandler = async (req, res) => {
    res.json(await servicio.interno(chatInternoSchema.parse(req.body)));
  };

  const publico: RequestHandler = async (req, res) => {
    res.json(await servicio.publico(chatPublicoSchema.parse(req.body)));
  };

  return { interno, publico };
}
