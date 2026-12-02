// Auditoría global: quién hizo qué y cuándo. Solo admin y jefatura.
import { Router } from 'express';
import { z } from 'zod';
import { paginacion } from '../../paginacion.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { RepoAuditoria } from './auditoria.repository.js';

// Jefatura ve el evento, pero no observaciones psicolaborales ni mensajes.
const SENSIBLES = new Set(['observaciones', 'transcriptText', 'texto', 'mensaje', 'cuerpo']);

const filtrosSchema = z.object({
  ...paginacion,
  actor: z.string().trim().max(120).optional(),
  entidad: z.string().trim().max(40).optional(),
  accion: z.string().trim().max(80).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});

export function rutasAuditoria(repo: RepoAuditoria): Router {
  const r = Router();
  r.get('/', async (req, res) => {
    const eventos = await repo.listarGlobal(filtrosSchema.parse(req.query));
    const usuario = res.locals.usuario as Usuario | undefined;
    if (usuario?.rol !== 'jefatura') {
      res.json(eventos);
      return;
    }
    res.json(eventos.map((evento) => ({
      ...evento,
      datos: Object.fromEntries(Object.entries(evento.datos).filter(([clave]) => !SENSIBLES.has(clave))),
    })));
  });
  return r;
}
