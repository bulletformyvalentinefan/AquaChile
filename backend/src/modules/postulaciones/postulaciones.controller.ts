// Controladores HTTP de postulaciones.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import { crearPostulacionSchema, filtrosPostulacionSchema } from './postulaciones.model.js';
import type { ServicioPostulaciones } from './postulaciones.service.js';

const idSchema = z.uuid();

function leerId(id: unknown): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado('Postulación');
  return r.data;
}

export function crearControladorPostulaciones(servicio: ServicioPostulaciones) {
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearPostulacionSchema.parse(req.body)));
  };
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosPostulacionSchema.parse(req.query)));
  };
  const aceptar: RequestHandler = async (req, res) => {
    res.json(await servicio.aceptar(leerId(req.params.id)));
  };
  const rechazar: RequestHandler = async (req, res) => {
    res.json(await servicio.rechazar(leerId(req.params.id)));
  };
  const procesarLote: RequestHandler = async (req, res) => {
    const { familia } = z.object({ familia: z.string().trim().min(1).max(60).optional() }).parse(req.body ?? {});
    res.json(await servicio.aceptarLote(familia));
  };
  return { crear, listar, aceptar, rechazar, procesarLote };
}
