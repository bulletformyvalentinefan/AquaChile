// Aplicación Express del pod interno. El único consumidor es aquachile-api.
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { config, llmConfigurado } from './config.js';
import { seleccionarConocimiento } from './conocimiento.js';
import { validarSalida } from './guardrails.js';
import { ErrorLlm, generar, type RespuestaLLm } from './llm.js';
import { sanitizarPerfil } from './politicaPerfil.js';
import { construirMensajes, type MensajeLlm } from './prompt.js';

const perfilSchema = z
  .object({
    candidatoNombre: z.string().max(200).nullable().optional(),
    cargo: z.string().max(200).nullable().optional(),
    familiaCargo: z.string().max(200).nullable().optional(),
    estado: z.string().max(100).nullable().optional(),
    responsable: z.string().max(200).nullable().optional(),
    observaciones: z.string().max(2000).nullable().optional(),
    cvTexto: z.string().max(30000).nullable().optional(),
    documentos: z.string().max(30000).nullable().optional(),
  })
  .strict();

const chatSchema = z
  .object({
    modo: z.enum(['publico', 'interno']),
    mensaje: z.string().trim().min(1).max(20000),
    historial: z
      .array(
        z
          .object({
            rol: z.enum(['usuario', 'asistente']),
            texto: z.string().max(2000),
          })
          .strict(),
      )
      .max(12)
      .default([]),
    perfil: perfilSchema.optional(),
    // Identificador estable de la conversación para el enrutamiento de OpenCode.
    sesion: z.string().trim().max(200).optional(),
  })
  .strict()
  .superRefine((datos, ctx) => {
    // El informe IA manda la transcripción completa; el chat público se mantiene corto.
    if (datos.modo === 'publico' && datos.mensaje.length > 1000) {
      ctx.addIssue({ code: 'custom', path: ['mensaje'], message: 'Máximo 1000 caracteres' });
    }
  });

export interface OpcionesAppAsistente {
  generarLlm?: (mensajes: MensajeLlm[], sesion?: string) => Promise<RespuestaLLm>;
  tokenInterno?: string;
}

export function crearApp(opciones: OpcionesAppAsistente = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  const generarLlm = opciones.generarLlm ?? ((mensajes: MensajeLlm[], sesion?: string) => generar(mensajes, { sesion }));
  const tokenInterno = opciones.tokenInterno ?? config.internalToken;

  if (config.nodeEnv === 'production' && !tokenInterno) {
    throw new Error('ASISTENTE_INTERNAL_TOKEN es obligatorio en producción.');
  }

  app.get('/salud', (_req, res) => {
    res.json({
      ok: true,
      servicio: 'aquachile-asistente',
      sanitizacion: 'siempre_activa',
    });
  });

  app.get('/salud/ready', (_req, res) => {
    if (!llmConfigurado()) {
      res.status(503).json({ ok: false, error: 'Sin claves de LLM configuradas' });
      return;
    }
    res.json({ ok: true, llm: 'configurado' });
  });

  app.post('/chat', async (req, res) => {
    if (tokenInterno) {
      const autorizacion = req.get('authorization') ?? '';
      if (autorizacion !== `Bearer ${tokenInterno}`) {
        res.status(401).json({ error: 'Token interno inválido' });
        return;
      }
    }

    const datos = chatSchema.parse(req.body);

    if (datos.modo === 'publico' && datos.perfil) {
      res.status(400).json({ error: 'El modo público no acepta perfil de candidato' });
      return;
    }

    const perfil =
      datos.modo === 'interno' && datos.perfil
        ? sanitizarPerfil(datos.perfil, config.maxCvChars, {
            soloExperiencia: config.perfilSoloExperiencia,
            bloquearIdentificadores: config.perfilBloquearIdentificadores,
            guardInjection: config.promptInjectionGuard,
            seccionesPermitidas: config.perfilSeccionesPermitidas,
          })
        : undefined;

    const conocimiento = datos.modo === 'publico' ? seleccionarConocimiento(datos.mensaje) : undefined;

    const mensajes = construirMensajes({
      modo: datos.modo,
      mensaje: datos.mensaje,
      historial: datos.historial,
      perfil,
      conocimiento,
      maxHistorialTurnos: config.maxHistorialTurnos,
      maxContextChars: config.maxContextChars,
    });

    try {
      const { texto, modelo } = await generarLlm(mensajes, datos.sesion);
      const salida = validarSalida(texto);

      res.json({
        respuesta: salida.texto,
        modelo,
        ...(perfil?.inyeccionDetectada
          ? { aviso: 'Se descartó contenido no confiable del perfil antes de responder.' }
          : {}),
        ...(salida.bloqueado ? { bloqueado: true } : {}),
      });
    } catch (error) {
      const detalle = error instanceof ErrorLlm ? error.detalles.join(' | ') : 'Error inesperado';
      console.error('Asistente LLM no disponible:', detalle);
      res.status(503).json({
        error: 'Asistente no disponible',
        ...(config.nodeEnv === 'development' ? { detalle } : {}),
      });
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Datos inválidos', campos: error.issues });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Error interno del asistente' });
  });

  return app;
}
