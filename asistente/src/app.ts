// Aplicación Express del pod interno. El único consumidor es aquachile-api.
import { timingSafeEqual } from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { config, llmConfigurado } from './config.js';
import { seleccionarConocimiento } from './conocimiento.js';
import { validarSalida, validarSalidaAgente } from './guardrails.js';
import { ErrorLlm, generar, type RespuestaLLm } from './llm.js';
import { sanitizarPerfil } from './politicaPerfil.js';
import { construirMensajes, construirMensajesAgente, type MensajeLlm } from './prompt.js';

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

const herramientaSchema = z
  .object({
    nombre: z.string().trim().min(1).max(80),
    descripcion: z.string().trim().min(1).max(500),
    argumentos: z.string().trim().max(500),
    requiereConfirmacion: z.boolean().default(false),
  })
  .strict();

const identidadSchema = z
  .object({
    nombre: z.string().trim().max(200),
    rol: z.string().trim().max(40),
  })
  .strict();

const contextoAgenteSchema = z
  .object({
    tipo: z.string().trim().max(40),
    id: z.string().trim().max(100).nullable(),
    etiqueta: z.string().trim().max(300),
    detalles: z
      .array(z.object({ etiqueta: z.string().max(80), valor: z.string().max(500) }).strict())
      .max(20)
      .default([]),
    archivos: z.array(z.string().max(300)).max(100).default([]),
  })
  .strict();

const chatSchema = z
  .object({
    modo: z.enum(['publico', 'interno', 'agente', 'informe']),
    mensaje: z.string().trim().min(1).max(20000),
    historial: z
      .array(
        z
          .object({
            rol: z.enum(['usuario', 'asistente']),
            // Los resultados de herramientas viajan en el historial del agente.
            texto: z.string().max(12000),
          })
          .strict(),
      )
      .max(20)
      .default([]),
    perfil: perfilSchema.optional(),
    // Identificador estable de la conversación para el enrutamiento de OpenCode.
    sesion: z.string().trim().max(200).optional(),
    // Solo para modo agente: catálogo, identidad y contexto del dashboard.
    herramientas: z.array(herramientaSchema).max(50).optional(),
    identidad: identidadSchema.optional(),
    contexto: contextoAgenteSchema.optional(),
    // Avisos sin leer del usuario. Viajan solo como títulos, sin nombres.
    recordatorios: z.array(z.string().trim().max(300)).max(5).default([]),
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
  // Perfil + historial del agente pueden superar 64 KB en un turno largo.
  app.use(express.json({ limit: '256kb' }));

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
      const esperado = Buffer.from(`Bearer ${tokenInterno}`);
      const recibido = Buffer.from(req.get('authorization') ?? '');
      if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
        res.status(401).json({ error: 'Token interno inválido' });
        return;
      }
    }

    const datos = chatSchema.parse(req.body);

    if (datos.modo === 'publico' && datos.perfil) {
      res.status(400).json({ error: 'El modo público no acepta perfil de candidato' });
      return;
    }

    const esAgente = datos.modo === 'agente';
    const esInforme = datos.modo === 'informe';
    const perfil =
      (datos.modo === 'interno' || esAgente || esInforme) && datos.perfil
        ? sanitizarPerfil(datos.perfil, config.maxCvChars, {
            soloExperiencia: config.perfilSoloExperiencia,
            bloquearIdentificadores: config.perfilBloquearIdentificadores,
            guardInjection: config.promptInjectionGuard,
            seccionesPermitidas: config.perfilSeccionesPermitidas,
          })
        : undefined;

    const conocimiento = datos.modo === 'publico' ? seleccionarConocimiento(datos.mensaje) : undefined;

    const mensajes = esAgente
      ? construirMensajesAgente({
          mensaje: datos.mensaje,
          historial: datos.historial,
          perfil,
          herramientas: datos.herramientas ?? [],
          identidad: datos.identidad,
          contexto: datos.contexto,
          recordatorios: datos.recordatorios,
          maxHistorialTurnos: config.maxHistorialTurnos,
          maxContextChars: config.maxContextChars,
        })
      : construirMensajes({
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

      // El modo agente devuelve JSON y el backend lo valida. Solo se revisa el
      // texto final para no romper el contrato del plan.
      if (esAgente) {
        res.json({
          respuesta: validarSalidaAgente(texto),
          modelo,
          ...(perfil?.inyeccionDetectada
            ? { aviso: 'Se descartó contenido no confiable del perfil antes de responder.' }
            : {}),
        });
        return;
      }

      if (esInforme) {
        res.json({
          respuesta: texto,
          modelo,
          ...(perfil?.inyeccionDetectada
            ? { aviso: 'Se descartó contenido no confiable del perfil antes de responder.' }
            : {}),
        });
        return;
      }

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

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Datos inválidos', campos: error.issues });
      return;
    }
    if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') {
      res.status(413).json({ error: 'La petición es demasiado grande' });
      return;
    }
    // body-parser adjunta el cuerpo crudo en `error.body`; nunca se loguea.
    if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
      return;
    }
    console.error(error instanceof Error ? (error.stack ?? error.message) : error);
    res.status(500).json({ error: 'Error interno del asistente' });
  });

  return app;
}
