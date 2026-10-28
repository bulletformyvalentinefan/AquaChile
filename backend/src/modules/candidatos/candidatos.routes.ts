// Endpoints de /api/candidatos.
import { Router } from 'express';
import { noImplementado } from '../../errores.js';
import type { RepoCandidatos } from './candidatos.repository.js';

export function rutasCandidatos(repo: RepoCandidatos): Router {
  const r = Router();

  // El formulario de solicitudes usa este listado para elegir al candidato.
  r.get('/', async (_req, res) => {
    res.json(await repo.listar());
  });

  // TODO: implementar con servicio + controlador (ver módulo solicitudes).
  r.get('/:id', noImplementado); // detalle de un candidato
  r.post('/', noImplementado); // registrar candidato (201)
  r.put('/:id', noImplementado); // editar candidato

  return r;
}
