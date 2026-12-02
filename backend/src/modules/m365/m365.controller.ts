// Controladores HTTP de /api/m365.
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import { guardarWorkspaceSchema } from './m365.model.js';
import type { ServicioM365 } from './m365.service.js';

const idSchema = z.uuid();

const filtrosItemsSchema = z.object({
  ruta: z.string().trim().max(400, { error: 'Máximo 400 caracteres' }).default(''),
  solicitudId: z.uuid().optional(),
});

const filtrosReunionesSchema = z.object({
  desde: z.iso.date({ error: 'Fecha inicial inválida' }).optional(),
  hasta: z.iso.date({ error: 'Fecha final inválida' }).optional(),
});

const agendarSchema = z.object({
  fecha: z.iso.date({ error: 'Fecha inválida' }),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'Hora inválida (HH:mm)' }),
});

export function crearControladorM365(servicio: ServicioM365) {
  const estado: RequestHandler = async (_req, res) => {
    res.json(await servicio.estado());
  };

  const guardar: RequestHandler = async (req, res) => {
    res.json(await servicio.guardar(guardarWorkspaceSchema.parse(req.body)));
  };

  const probar: RequestHandler = async (_req, res) => {
    res.json(await servicio.probar());
  };

  const sincronizarEquipo: RequestHandler = async (_req, res) => {
    res.json(await servicio.sincronizarEquipo());
  };

  const tareas: RequestHandler = async (_req, res) => {
    res.json(await servicio.tareas());
  };

  const tablero: RequestHandler = async (_req, res) => {
    res.json(await servicio.tablero(res.locals.usuario as Usuario));
  };

  const archivos: RequestHandler = async (req, res) => {
    const { ruta, solicitudId } = filtrosItemsSchema.parse(req.query);
    res.json(await servicio.archivos(ruta, res.locals.usuario as Usuario, solicitudId));
  };

  const items: RequestHandler = async (req, res) => {
    const { ruta } = filtrosItemsSchema.parse(req.query);
    res.json(await servicio.items(ruta));
  };

  const reuniones: RequestHandler = async (req, res) => {
    const filtros = filtrosReunionesSchema.parse(req.query);
    res.json(await servicio.reuniones(filtros.desde, filtros.hasta));
  };

  const sincronizar: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    res.status(202).json(await servicio.sincronizarSolicitud(id.data));
  };

  const enviarCorreo: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    res.status(202).json(await servicio.enviarCorreoSolicitud(id.data, res.locals.usuario as Usuario));
  };

  const agendar: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    const { fecha, hora } = agendarSchema.parse(req.body);
    const usuario = res.locals.usuario as Usuario;
    res.json(await servicio.agendar(id.data, fecha, hora, usuario.correo, usuario));
  };

  const generarInforme: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    res.status(201).json(await servicio.generarInforme(id.data, res.locals.usuario as Usuario));
  };

  const procesarTranscripcion: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    res.json(await servicio.procesarTranscripcion(id.data, res.locals.usuario as Usuario));
  };

  const generarInformeIA: RequestHandler = async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw noEncontrado('Solicitud');
    res.status(201).json(await servicio.generarInformeIA(id.data, res.locals.usuario as Usuario));
  };

  return {
    estado, guardar, probar, sincronizarEquipo, tareas, tablero, archivos, items, reuniones, sincronizar,
    enviarCorreo, agendar, generarInforme, procesarTranscripcion, generarInformeIA,
  };
}
