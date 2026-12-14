// Identificador de petición para correlacionar los logs del ingress con los de
// la API. Se acepta uno del cliente solo si tiene un formato seguro.
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const FORMATO_ID = /^[A-Za-z0-9._-]{8,128}$/;

export const idPeticion: RequestHandler = (req, res, next) => {
  const recibido = req.get('x-request-id')?.trim();
  const id = recibido && FORMATO_ID.test(recibido) ? recibido : randomUUID();
  res.locals.requestId = id;
  res.set('X-Request-Id', id);
  next();
};
