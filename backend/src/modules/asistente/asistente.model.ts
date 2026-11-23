// Validaciones del asistente. El cliente solo envía el mensaje, el historial
// y, en modo interno, el id de la solicitud. El contexto se arma en el servidor.
import { z } from 'zod';

const mensaje = z.string().trim().min(1, { error: 'Escribe una pregunta' }).max(1000, { error: 'Máximo 1000 caracteres' });

const historial = z
  .array(
    z
      .object({
        rol: z.enum(['usuario', 'asistente']),
        texto: z.string().max(2000),
      })
      .strict(),
  )
  .max(12)
  .default([]);

export const chatInternoSchema = z
  .object({
    mensaje,
    historial,
    solicitudId: z.uuid({ error: 'Solicitud inválida' }).optional(),
    candidatoId: z.uuid({ error: 'Candidato inválido' }).optional(),
  })
  .strict()
  .refine((d) => !(d.solicitudId && d.candidatoId), {
    error: 'Indica una solicitud o un candidato, no ambos',
    path: ['solicitudId'],
  });

export const chatPublicoSchema = z
  .object({
    mensaje,
    historial,
  })
  .strict();

export type ChatInterno = z.infer<typeof chatInternoSchema>;
export type ChatPublico = z.infer<typeof chatPublicoSchema>;

export const crearConversacionSchema = z
  .object({
    solicitudId: z.uuid({ error: 'Solicitud inválida' }).optional(),
    candidatoId: z.uuid({ error: 'Candidato inválido' }).optional(),
    tipo: z.enum(['general', 'solicitud', 'candidato', 'postulaciones']).optional(),
    nueva: z.boolean().optional(),
  })
  .strict()
  .refine((d) => {
    if (d.tipo === 'general' || d.tipo === 'postulaciones') return !d.solicitudId && !d.candidatoId;
    if (d.tipo === 'solicitud') return Boolean(d.solicitudId) && !d.candidatoId;
    if (d.tipo === 'candidato') return Boolean(d.candidatoId) && !d.solicitudId;
    return !(d.solicitudId && d.candidatoId);
  }, {
    error: 'El contexto no coincide con los identificadores enviados',
    path: ['tipo'],
  });

export type CrearConversacion = z.infer<typeof crearConversacionSchema>;

export const cambiarContextoSchema = z
  .object({
    tipo: z.enum(['general', 'solicitud', 'candidato', 'postulaciones']),
    id: z.uuid({ error: 'Contexto inválido' }).optional(),
  })
  .strict()
  .refine((d) => {
    if (d.tipo === 'general' || d.tipo === 'postulaciones') return !d.id;
    return Boolean(d.id);
  }, {
    error: 'Indica un identificador para este contexto',
    path: ['id'],
  });

export type CambiarContexto = z.infer<typeof cambiarContextoSchema>;

export const renombrarConversacionSchema = z
  .object({
    titulo: z.string().trim().min(1, { error: 'Escribe un título' }).max(200, { error: 'Máximo 200 caracteres' }),
  })
  .strict();

export type RenombrarConversacion = z.infer<typeof renombrarConversacionSchema>;

export const contextoConversacionSchema = z
  .object({
    solicitudId: z.uuid({ error: 'Solicitud inválida' }).optional(),
    candidatoId: z.uuid({ error: 'Candidato inválido' }).optional(),
  })
  .strict()
  .refine((d) => !(d.solicitudId && d.candidatoId), {
    error: 'Indica una solicitud o un candidato, no ambos',
    path: ['solicitudId'],
  });

export type ContextoConversacion = z.infer<typeof contextoConversacionSchema>;

export const enviarMensajeSchema = z
  .object({ mensaje })
  .strict();

export type EnviarMensaje = z.infer<typeof enviarMensajeSchema>;
