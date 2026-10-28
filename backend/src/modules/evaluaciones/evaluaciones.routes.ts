// Endpoints de /api/evaluaciones (RF09).
import { Router } from 'express';
import { noImplementado } from '../../errores.js';

// TODO: crear evaluaciones.model.ts, .repository.ts, .service.ts y .controller.ts
// siguiendo el módulo solicitudes. Campos: solicitudId, fechaEvaluacion, resultado,
// observaciones y estado. Necesita la tabla `evaluaciones` (database/schema.sql).
export function rutasEvaluaciones(): Router {
  const r = Router();
  r.get('/', noImplementado); // ?solicitudId=... → evaluaciones de una solicitud
  r.post('/', noImplementado); // registrar evaluación (201)
  r.put('/:id', noImplementado); // actualizar evaluación
  return r;
}
