// Controladores HTTP de evaluaciones: validan la petición y responden.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import { actualizarEvaluacionSchema, crearEvaluacionSchema, filtrosEvaluacionSchema } from './evaluaciones.model.js';
import type { ServicioEvaluaciones } from './evaluaciones.service.js';

const idSchema = z.uuid();

// Un id con formato inválido no puede existir: se responde 404, no 400.
function leerId(id: unknown): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado('Evaluación');
  return r.data;
}

export function crearControladorEvaluaciones(servicio: ServicioEvaluaciones) {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosEvaluacionSchema.parse(req.query)));
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtener(leerId(req.params.id)));
  };
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearEvaluacionSchema.parse(req.body)));
  };
  const actualizar: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizar(leerId(req.params.id), actualizarEvaluacionSchema.parse(req.body)));
  };
  return { listar, obtener, crear, actualizar };
}
