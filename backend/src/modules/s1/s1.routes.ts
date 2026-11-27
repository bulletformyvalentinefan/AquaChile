// Endpoints de catálogos, perfiles y requisiciones.
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { exigirRol } from '../../middleware/sesion.js';
import { noEncontrado } from '../../errores.js';
import {
  crearPerfilSchema,
  crearRequisicionSchema,
  decisionSchema,
  filtrosRequisicionSchema,
} from './s1.model.js';
import type { ServicioS1 } from './s1.service.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';

const idSchema = z.uuid();
const accionSchema = z.enum(['enviar', 'aprobar', 'rechazar', 'publicar', 'cerrar', 'cancelar']);

function leerId(valor: unknown): string {
  const id = idSchema.safeParse(valor);
  if (!id.success) throw noEncontrado('Registro');
  return id.data;
}

export function rutasS1(servicio: ServicioS1): Router {
  const catalogos: RequestHandler = async (_req, res) => {
    res.json(await servicio.catalogos());
  };
  const listarPerfiles: RequestHandler = async (req, res) => {
    const cargoId = typeof req.query.cargoId === 'string' ? req.query.cargoId : undefined;
    res.json(await servicio.listarPerfiles(cargoId));
  };
  const crearPerfil: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crearPerfil(crearPerfilSchema.parse(req.body)));
  };
  const actualizarPerfil: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizarPerfil(leerId(req.params.id), crearPerfilSchema.parse(req.body)));
  };
  const aprobarPerfil: RequestHandler = async (req, res) => {
    res.json(await servicio.aprobarPerfil(leerId(req.params.id), res.locals.usuario as Usuario));
  };
  const listarRequisiciones: RequestHandler = async (req, res) => {
    res.json(await servicio.listarRequisiciones(filtrosRequisicionSchema.parse(req.query), res.locals.usuario as Usuario));
  };
  const obtenerRequisicion: RequestHandler = async (req, res) => {
    res.json(await servicio.obtenerRequisicion(leerId(req.params.id), res.locals.usuario as Usuario));
  };
  const crearRequisicion: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crearRequisicion(crearRequisicionSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const actualizarRequisicion: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizarRequisicion(
      leerId(req.params.id),
      crearRequisicionSchema.parse(req.body),
      res.locals.usuario as Usuario,
    ));
  };
  const accionRequisicion: RequestHandler = async (req, res) => {
    const accion = accionSchema.parse(req.params.accion);
    const decision = req.body ? decisionSchema.parse(req.body) : undefined;
    res.json(await servicio.accion(leerId(req.params.id), accion, res.locals.usuario as Usuario, decision));
  };

  const r = Router();
  r.get('/catalogos', catalogos);
  // Lectura para la evaluación; administración solo admin y jefatura.
  r.get('/perfiles', exigirRol('admin', 'analista', 'evaluador', 'jefatura'), listarPerfiles);
  r.post('/perfiles', exigirRol('admin', 'jefatura'), crearPerfil);
  r.put('/perfiles/:id', exigirRol('admin', 'jefatura'), actualizarPerfil);
  r.post('/perfiles/:id/aprobar', exigirRol('admin', 'jefatura'), aprobarPerfil);
  r.get('/requisiciones', exigirRol('admin', 'analista', 'jefatura'), listarRequisiciones);
  r.post('/requisiciones', exigirRol('admin', 'analista', 'jefatura'), crearRequisicion);
  r.get('/requisiciones/:id', exigirRol('admin', 'analista', 'jefatura'), obtenerRequisicion);
  r.put('/requisiciones/:id', exigirRol('admin', 'analista', 'jefatura'), actualizarRequisicion);
  r.post('/requisiciones/:id/:accion', exigirRol('admin', 'analista', 'jefatura'), accionRequisicion);
  return r;
}

export function rutasPublicasEmpleos(servicio: ServicioS1): Router {
  const listar: RequestHandler = async (req, res) => {
    res.json(await servicio.listarPublicas(filtrosRequisicionSchema.parse(req.query)));
  };
  const obtener: RequestHandler = async (req, res) => {
    res.json(await servicio.obtenerPublica(leerId(req.params.id)));
  };
  const r = Router();
  r.get('/', listar);
  r.get('/:id', obtener);
  return r;
}
