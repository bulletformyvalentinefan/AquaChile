// Errores HTTP y middleware que los transforma en respuestas JSON claras.
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public campos?: Record<string, string>,
  ) {
    super(message);
  }
}

export const noEncontrado = (que: string) => new HttpError(404, `${que} no encontrado`);

export const manejarErrores: ErrorRequestHandler = (err, _req, res, next) => {
  // Si la respuesta ya empezó, Express debe cerrar la conexión, no reescribirla.
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof ZodError) {
    const campos: Record<string, string> = {};
    for (const issue of err.issues) campos[issue.path.join('.') || '_'] ??= issue.message;
    res.status(400).json({ error: 'Datos inválidos', campos });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.campos ? { campos: err.campos } : {}) });
    return;
  }
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'La petición es demasiado grande' });
    return;
  }
  // body-parser agrega `err.body` con el cuerpo crudo; nunca se loguea.
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
    return;
  }
  console.error(err instanceof Error ? (err.stack ?? err.message) : err);
  res.status(500).json({ error: 'Error interno del servidor' });
};
