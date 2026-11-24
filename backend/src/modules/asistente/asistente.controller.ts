import type { RequestHandler, Response } from 'express';
import { z } from 'zod';
import { noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import {
  cambiarContextoSchema,
  chatInternoSchema,
  chatPublicoSchema,
  contextoConversacionSchema,
  crearConversacionSchema,
  enviarMensajeSchema,
  renombrarConversacionSchema,
} from './asistente.model.js';
import type { ServicioAsistente } from './asistente.service.js';

const idSchema = z.uuid();

function leerId(id: unknown): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw noEncontrado('Conversación');
  return r.data;
}

function usuario(res: Response): Usuario {
  return res.locals.usuario as Usuario;
}

export function crearControladorAsistente(servicio: ServicioAsistente) {
  const interno: RequestHandler = async (req, res) => {
    res.json(await servicio.interno(chatInternoSchema.parse(req.body), usuario(res)));
  };

  const publico: RequestHandler = async (req, res) => {
    res.json(await servicio.publico(chatPublicoSchema.parse(req.body)));
  };

  const listarConversaciones: RequestHandler = async (_req, res) => {
    res.json(await servicio.listarConversaciones(usuario(res).id));
  };

  const crearConversacion: RequestHandler = async (req, res) => {
    res.json(await servicio.crearConversacion(usuario(res), crearConversacionSchema.parse(req.body)));
  };

  const previsualizarConversacion: RequestHandler = async (req, res) => {
    res.json(await servicio.previsualizarConversacion(usuario(res), contextoConversacionSchema.parse(req.query)));
  };

  const obtenerConversacion: RequestHandler = async (req, res) => {
    res.json(await servicio.obtenerConversacion(usuario(res), leerId(req.params.id)));
  };

  const enviarMensaje: RequestHandler = async (req, res) => {
    const { mensaje } = enviarMensajeSchema.parse(req.body);
    res.json(await servicio.enviarEnConversacion(usuario(res), leerId(req.params.id), mensaje));
  };

  const renombrar: RequestHandler = async (req, res) => {
    const { titulo } = renombrarConversacionSchema.parse(req.body);
    res.json(await servicio.renombrarConversacion(usuario(res).id, leerId(req.params.id), titulo));
  };

  const eliminar: RequestHandler = async (req, res) => {
    await servicio.eliminarConversacion(usuario(res).id, leerId(req.params.id));
    res.status(204).end();
  };

  const identidad: RequestHandler = async (_req, res) => {
    res.json(servicio.identidad(usuario(res)));
  };

  const cambiarContexto: RequestHandler = async (req, res) => {
    res.json(await servicio.cambiarContexto(
      usuario(res),
      leerId(req.params.id),
      cambiarContextoSchema.parse(req.body),
    ));
  };

  const confirmarAccion: RequestHandler = async (req, res) => {
    res.json(await servicio.confirmarAccion(
      usuario(res),
      leerId(req.params.id),
      leerId(req.params.accionId),
    ));
  };

  const cancelarAccion: RequestHandler = async (req, res) => {
    res.json(await servicio.cancelarAccion(
      usuario(res),
      leerId(req.params.id),
      leerId(req.params.accionId),
    ));
  };

  return {
    interno,
    publico,
    listarConversaciones,
    crearConversacion,
    previsualizarConversacion,
    obtenerConversacion,
    enviarMensaje,
    renombrar,
    eliminar,
    identidad,
    cambiarContexto,
    confirmarAccion,
    cancelarAccion,
  };
}
