// Endpoint de /api/dashboard (RF10).
import { Router } from 'express';
import { noImplementado } from '../../errores.js';

// TODO: devolver los indicadores del caso calculados con SQL:
//   { totalCandidatos, pendientes, enProceso, finalizadas }
export function rutasDashboard(): Router {
  const r = Router();
  r.get('/', noImplementado);
  return r;
}
