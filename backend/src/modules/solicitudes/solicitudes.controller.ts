// Controladores HTTP: leen y validan la petición, llaman al servicio y responden.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import {
  actualizarSolicitudSchema,
  asignarMasivoSchema,
  cambiarEstadoSchema,
  cierreMasivoSchema,
  cierreSolicitudSchema,
  confirmacionSchema,
  contactarCandidatoSchema,
  crearSolicitudSchema,
  filtrosSchema,
  moverPlannerSchema,
  registrarEntrevistaSchema,
  solicitarInformacionSchema,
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
  // Evaluador: solo sus asignadas. Jefatura: solo las ligadas a sus requisiciones.
  async function exigirAcceso(id: string, usuario: Usuario) {
    if (usuario.rol === 'evaluador') {
      const solicitud = await servicio.obtener(id);
      if (solicitud.responsableId !== usuario.id) throw noEncontrado('Solicitud');
    }
    if (usuario.rol === 'jefatura' && !(await servicio.esDeJefatura(id, usuario.id))) {
      throw noEncontrado('Solicitud');
    }
  }

  const listar: RequestHandler = async (req, res) => {
    const filtros = filtrosSchema.parse(req.query);
    const usuario = res.locals.usuario as Usuario;
    if (usuario.rol === 'evaluador') {
      res.json(await servicio.listar({ ...filtros, responsableId: usuario.id }));
      return;
    }
    if (usuario.rol === 'jefatura') {
      res.json(await servicio.listar({ ...filtros, jefaturaId: usuario.id }));
      return;
    }
    res.json(await servicio.listar(filtros));
  };
  const obtener: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.json(await servicio.obtener(id));
  };
  const eventos: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.json(await servicio.eventos(id));
  };
  const crear: RequestHandler = async (req, res) => {
    res.status(201).json(await servicio.crear(crearSolicitudSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const actualizar: RequestHandler = async (req, res) => {
    res.json(await servicio.actualizar(leerId(req.params.id), actualizarSolicitudSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const cambiarEstado: RequestHandler = async (req, res) => {
    const { estado } = cambiarEstadoSchema.parse(req.body);
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.json(await servicio.cambiarEstado(id, estado, res.locals.usuario as Usuario));
  };
  const cerrar: RequestHandler = async (req, res) => {
    res.json(await servicio.cerrar(
      leerId(req.params.id),
      cierreSolicitudSchema.parse(req.body),
      res.locals.usuario as Usuario,
    ));
  };
  const cerrarMasivo: RequestHandler = async (req, res) => {
    const { ids, ...datos } = cierreMasivoSchema.parse(req.body);
    res.json(await servicio.cerrarMasivo(ids, datos, res.locals.usuario as Usuario));
  };
  const carga: RequestHandler = async (_req, res) => {
    res.json(await servicio.carga());
  };
  const asignarMasivo: RequestHandler = async (req, res) => {
    const datos = asignarMasivoSchema.parse(req.body);
    res.json(await servicio.asignarMasivo(datos.ids, datos, res.locals.usuario as Usuario));
  };
  const moverPlanner: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    const usuario = res.locals.usuario as Usuario;
    await exigirAcceso(id, usuario);
    res.json(await servicio.moverPlanner(id, moverPlannerSchema.parse(req.body), usuario));
  };
  const registrarEntrevista: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.json(await servicio.registrarEntrevista(id, registrarEntrevistaSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const cancelarEntrevista: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.json(await servicio.cancelarEntrevista(id, res.locals.usuario as Usuario));
  };
  const solicitarInformacion: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.status(202).json(await servicio.solicitarInformacion(id, solicitarInformacionSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const contactar: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    res.status(202).json(await servicio.contactar(id, contactarCandidatoSchema.parse(req.body), res.locals.usuario as Usuario));
  };
  const marcarConfirmacion: RequestHandler = async (req, res) => {
    const id = leerId(req.params.id);
    await exigirAcceso(id, res.locals.usuario as Usuario);
    const { confirmacion } = confirmacionSchema.parse(req.body);
    res.json(await servicio.marcarConfirmacion(id, confirmacion, res.locals.usuario as Usuario));
  };
  return { listar, obtener, eventos, crear, actualizar, cambiarEstado, cerrar, cerrarMasivo, carga, asignarMasivo, moverPlanner, registrarEntrevista, cancelarEntrevista, solicitarInformacion, contactar, marcarConfirmacion };
}
