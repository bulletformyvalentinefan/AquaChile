// Controladores HTTP: leen y validan la petición, llaman al servicio y responden.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import {
  actualizarSolicitudSchema,
  cambiarEstadoSchema,
  crearSolicitudSchema,
  filtrosSchema,
  moverPlannerSchema,
  registrarEntrevistaSchema,
} from './solicitudes.model.js';
import type { ServicioSolicitudes } from './solicitudes.service.js';

const idSchema = z.uuid();

// Un id con formato inválido no puede existir: se responde 404, no 400.
function leerId(id: unknown): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado('Solicitud');
  return r.data;
}

export function crearControladorSolicitudes(servicio: ServicioSolicitudes) {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listar(filtrosSchema.parse(req.query)));
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtener(leerId(req.params.id)));
  };
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearSolicitudSchema.parse(req.body)));
  };
  const actualizar: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizar(leerId(req.params.id), actualizarSolicitudSchema.parse(req.body)));
  };
  const cambiarEstado: RequestHandler = async (req, res) => {
    const { estado } = cambiarEstadoSchema.parse(req.body);
    res.json(await servicio.cambiarEstado(leerId(req.params.id), estado));
  };
  const moverPlanner: RequestHandler = async (req, res) => {
    res.json(await servicio.moverPlanner(leerId(req.params.id), moverPlannerSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const registrarEntrevista: RequestHandler = async (req, res) => {
    res.json(await servicio.registrarEntrevista(leerId(req.params.id), registrarEntrevistaSchema.parse(req.body)));
  };
  return { listar, obtener, crear, actualizar, cambiarEstado, moverPlanner, registrarEntrevista };
}
