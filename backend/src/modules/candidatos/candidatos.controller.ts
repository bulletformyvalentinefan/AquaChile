// Controladores HTTP de candidatos: validan la petición, llaman al servicio y responden.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import { actualizarCandidatoSchema, crearCandidatoSchema, filtrosCandidatosSchema } from './candidatos.model.js';
import type { ServicioCandidatos } from './candidatos.service.js';

const idSchema = z.uuid();

// Un id con formato inválido no puede existir: se responde 404, no 400.
function leerId(id: unknown): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado('Candidato');
  return r.data;
}

export function crearControladorCandidatos(servicio: ServicioCandidatos) {
  const listar: RequestHandler = async (req, res) => {
    const filtros = filtrosCandidatosSchema.parse(req.query);
    const usuario = res.locals.usuario as { id: string; rol: string } | undefined;
    // El evaluador solo ve personas con alguna solicitud asignada a él.
    res.json(await servicio.listar(
      usuario?.rol === 'evaluador' ? { ...filtros, responsableId: usuario.id } : filtros,
    ));
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtener(leerId(req.params.id)));
  };
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearCandidatoSchema.parse(req.body)));
  };
  const actualizar: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizar(leerId(req.params.id), actualizarCandidatoSchema.parse(req.body)));
  };
  const eliminar: RequestHandler = async (req, res) => {
    await servicio.eliminar(leerId(req.params.id));
    res.status(204).end();
  };
  return { listar, obtener, crear, actualizar, eliminar };
}
