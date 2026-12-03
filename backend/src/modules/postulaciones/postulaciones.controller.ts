// Controladores HTTP de postulaciones.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import { aceptarPostulacionSchema, crearPostulacionSchema, filtrosPostulacionSchema, rechazarPostulacionSchema } from './postulaciones.model.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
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
    const { responsableId } = aceptarPostulacionSchema.parse(req.body);
    res.json(await servicio.aceptar(leerId(req.params.id), responsableId, res.locals.usuario as Usuario));
  };
  const rechazar: RequestHandler = async (req, res) => {
    const { motivo } = rechazarPostulacionSchema.parse(req.body ?? {});
    res.json(await servicio.rechazar(leerId(req.params.id), motivo, res.locals.usuario as Usuario));
  };
  const eliminar: RequestHandler = async (req, res) => {
    await servicio.eliminar(leerId(req.params.id));
    res.status(204).end();
  };
  return { crear, listar, aceptar, rechazar, eliminar };
}
