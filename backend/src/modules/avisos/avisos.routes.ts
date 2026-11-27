// Endpoints de la campanita y de las preferencias de notificación.
import { Router, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import { preferenciasAvisoSchema } from './avisos.model.js';
import type { ServicioAvisos } from './avisos.service.js';

const idSchema = z.uuid();
const limiteSchema = z.coerce.number().int().min(1).max(50).default(20);

export function rutasAvisos(servicio: ServicioAvisos): Router {
  const usuario = (res: Response) => res.locals.usuario as Usuario;

  const listar: RequestHandler = async (req, res) => {
    const limite = limiteSchema.parse(req.query.limite ?? 20);
    res.json(await servicio.listar(usuario(res).id, limite));
  };

  const resumen: RequestHandler = async (_req, res) => {
    res.json(await servicio.resumen(usuario(res).id));
  };

  const marcarLeida: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) {
      res.status(404).json({ error: 'Aviso no encontrado' });
      return;
    }
    const ok = await servicio.marcarLeida(id.data, usuario(res).id);
    if (!ok) {
      res.status(404).json({ error: 'Aviso no encontrado' });
      return;
    }
    res.status(204).end();
  };

  const leerTodas: RequestHandler = async (_req, res) => {
    res.json({ actualizadas: await servicio.leerTodas(usuario(res).id) });
  };

  const preferencias: RequestHandler = async (_req, res) => {
    const actual = usuario(res);
    res.json({ ...(await servicio.preferencias(actual.id)), correoUsuario: actual.correo });
  };

  const guardarPreferencias: RequestHandler = async (req, res) => {
    const datos = preferenciasAvisoSchema.parse(req.body);
    res.json(await servicio.guardarPreferencias(usuario(res).id, {
      campanita: datos.campanita,
      correo: datos.correo,
      correoDestino: datos.correoDestino ?? null,
    }));
  };

  const r = Router();
  r.get('/', listar);
  r.get('/resumen', resumen);
  r.get('/preferencias', preferencias);
  r.put('/preferencias', guardarPreferencias);
  r.post('/leer-todas', leerTodas);
  r.patch('/:id/leida', marcarLeida);
  return r;
}
