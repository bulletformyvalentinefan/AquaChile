// Modelo de la cola de correos. El envío real se hace por HTTP a la API de Brevo.
import { z } from 'zod';
import { paginacion } from '../../paginacion.js';

export const PLANTILLAS = [
  'postulacion_recibida',
  'postulacion_aceptada',
  'postulacion_rechazada',
  'solicitud_creada',
  'solicitud_asignada',
  'entrevista_agendada',
  'entrevista_reagendada',
  'entrevista_cancelada',
  'recordatorio_entrevista',
  'informacion_adicional',
  'soporte_solicitud',
  'evaluacion_completada',
  'informe_enviado',
] as const;
export type PlantillaMensaje = (typeof PLANTILLAS)[number];

export type EstadoMensaje = 'pendiente' | 'procesando' | 'enviado' | 'error';

export interface Mensaje {
  id: string;
  candidatoId: string | null;
  solicitudId: string | null;
  postulacionId: string | null;
  destinatario: string;
  plantilla: PlantillaMensaje;
  asunto: string;
  cuerpo: string;
  estado: EstadoMensaje;
  intentos: number;
  proximoIntento: string;
  ultimoError: string | null;
  metadata: Record<string, unknown>;
  creadoEn: string;
  enviadoEn: string | null;
}

export interface NuevoMensaje {
  candidatoId?: string | null;
  solicitudId?: string | null;
  postulacionId?: string | null;
  destinatario: string;
  plantilla: PlantillaMensaje;
  asunto: string;
  cuerpo: string;
  metadata?: Record<string, unknown>;
}

export const filtrosMensajeSchema = z.object({
  ...paginacion,
  solicitudId: z.uuid().optional(),
  candidatoId: z.uuid().optional(),
  postulacionId: z.uuid().optional(),
  estado: z.enum(['pendiente', 'procesando', 'enviado', 'error']).optional(),
});
export type FiltrosMensaje = z.infer<typeof filtrosMensajeSchema>;
