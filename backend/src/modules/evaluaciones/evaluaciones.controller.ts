// Controladores HTTP de evaluaciones: validan la petición y responden.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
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
  const usuario = (res: Parameters<RequestHandler>[1]) => res.locals.usuario as Usuario | undefined;

  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosEvaluacionSchema.parse(req.query), usuario(res)));
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtener(leerId(req.params.id), usuario(res)));
  };
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearEvaluacionSchema.parse(req.body), usuario(res)));
  };
  const actualizar: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizar(leerId(req.params.id), actualizarEvaluacionSchema.parse(req.body), usuario(res)));
  };
  return { listar, obtener, crear, actualizar };
}
