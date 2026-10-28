// Endpoints de /api/auth (RF01: ingreso simple con usuarios ficticios).
import { Router } from 'express';
import { noImplementado } from '../../errores.js';

// TODO: login simulado. Recibe { correo } de un usuario de la tabla `usuarios`
// y devuelve el usuario con su rol. Ver también middleware/sesion.ts.
export function rutasAuth(): Router {
  const r = Router();
  r.post('/login', noImplementado);
  return r;
}
