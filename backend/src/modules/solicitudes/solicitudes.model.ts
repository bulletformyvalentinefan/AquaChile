// Modelo y validaciones de una solicitud de evaluación (RF04 a RF08).
import { z } from 'zod';
import {
  ESTADOS_SOLICITUD,
  ETAPAS_PLANNER,
  FAMILIAS_CARGO,
  RESULTADOS_PROCESO,
  type EstadoSolicitud,
  type EtapaPlanner,
  type ResultadoProceso,
} from '../../catalogos.js';
import { paginacion } from '../../paginacion.js';

export interface Solicitud {
  id: string;
  candidatoId: string;
  candidatoNombre: string;
  cargo: string;
  familia: string;
  fechaSolicitud: string; // YYYY-MM-DD
  estado: EstadoSolicitud;
  etapaPlanner: EtapaPlanner;
  fechaEntrevista: string | null; // YYYY-MM-DD
  horaEntrevista: string | null; // HH:mm
  reunionInicioEn: string | null; // Inicio real según asistencia de Teams
  reunionFinEn: string | null; // Fin real según asistencia de Teams
  teamsMeetingId: string | null;
  joinWebUrl: string | null;
  calendarioTipo: 'teams' | 'google' | 'local' | null;
  calendarEventUrl: string | null;
  googleEventId: string | null;
  // Evento del organizador en su Google Calendar cuando la entrevista es de Teams.
  organizadorGoogleEventUrl: string | null;
  organizadorGoogleEventId: string | null;
  icsSequence: number;
  recordatorioEnviado: boolean;
  confirmacion: 'pendiente' | 'confirmada' | 'rechazada' | 'reagendar';
  transcriptStatus: string;
  transcriptText: string | null;
  transcriptUrl: string | null;
  categoria: string | null; // resultado de la evaluación completada
  responsableId: string | null;
  responsableNombre: string | null;
  observaciones: string;
  sharepointFolderId: string | null;
  sharepointFolderUrl: string | null;
  sharepointFolderPath: string | null;
  plannerTaskId: string | null;
  plannerEtag: string | null;
  informeIaEstado: 'pendiente' | 'procesando' | 'listo' | 'error';
  informeIaEn: string | null;
  resultadoProceso: ResultadoProceso | null;
  motivoCierre: string | null;
  cerradaEn: string | null;
  cerradaPor: string | null;
  etapaDesde: string;
  syncEstado: string;
  lastSyncAt: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

const cargo = z.string().trim().min(2, { error: 'Ingresa el cargo' }).max(120, { error: 'Máximo 120 caracteres' });
const familia = z.enum(FAMILIAS_CARGO, { error: 'Selecciona una familia de cargo válida' });
const responsableId = z.uuid({ error: 'Responsable inválido' }).nullable();
// Incluye hasta 1000 caracteres de mensaje público, 500 de enlace y sus etiquetas.
const observaciones = z.string().trim().max(2000, { error: 'Máximo 2000 caracteres' });

export const crearSolicitudSchema = z.object({
  candidatoId: z.uuid({ error: 'Selecciona un candidato' }),
  cargo,
  familia,
  fechaSolicitud: z.iso.date({ error: 'Fecha inválida' }).optional(),
  responsableId: responsableId.optional(),
  observaciones: observaciones.default(''),
});
export type NuevaSolicitud = z.infer<typeof crearSolicitudSchema>;

export const actualizarSolicitudSchema = z
  .object({
    cargo,
    familia,
    responsableId,
    observaciones,
    // Evento del organizador en su Google Calendar cuando la entrevista es de Teams.
    organizadorGoogleEventUrl: z.string().trim().url({ error: 'Enlace de calendario inválido' }).max(2000)
      .refine((valor) => /^https:\/\/(calendar\.google\.com|www\.google\.com\/calendar)\//i.test(valor), {
        error: 'Usa un enlace de Google Calendar',
      })
      .optional(),
    organizadorGoogleEventId: z.string().trim().max(500).optional(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { error: 'No hay cambios para guardar' });
export type CambiosSolicitud = z.infer<typeof actualizarSolicitudSchema>;

export const cambiarEstadoSchema = z.object({
  estado: z.enum(ESTADOS_SOLICITUD, { error: 'Estado inválido' }),
});

export const confirmacionSchema = z.object({
  confirmacion: z.enum(['pendiente', 'confirmada', 'rechazada', 'reagendar'], { error: 'Confirmación inválida' }),
});

export const solicitarInformacionSchema = z.object({
  detalle: z.string().trim().min(10, { error: 'Explica qué antecedentes faltan' }).max(1000),
  documentos: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
});
export type SolicitarInformacion = z.infer<typeof solicitarInformacionSchema>;

export const contactarCandidatoSchema = z.object({
  asunto: z.string().trim().min(3, { error: 'Ingresa un asunto' }).max(120),
  mensaje: z.string().trim().min(10, { error: 'Escribe el mensaje' }).max(2000),
});
export type ContactarCandidato = z.infer<typeof contactarCandidatoSchema>;

export const moverPlannerSchema = z.object({
  etapa: z.enum(ETAPAS_PLANNER, { error: 'Etapa del Planner inválida' }),
  fechaEntrevista: z.iso.date({ error: 'Fecha de entrevista inválida' }).nullable().optional(),
});
export type MoverPlanner = z.infer<typeof moverPlannerSchema>;

export const cierreSolicitudSchema = z.object({
  resultado: z.enum(RESULTADOS_PROCESO, { error: 'Selecciona un resultado del proceso' }),
  motivo: z.string().trim().max(2000, { error: 'Máximo 2000 caracteres' }).default(''),
}).refine((d) => d.resultado === 'Contratado' || d.motivo.length >= 5, {
  error: 'Explica el motivo del cierre',
  path: ['motivo'],
});
export type CierreSolicitud = z.infer<typeof cierreSolicitudSchema>;

export const cierreMasivoSchema = cierreSolicitudSchema.and(z.object({
  ids: z.array(z.uuid({ error: 'Solicitud inválida' })).min(1, { error: 'Selecciona al menos una solicitud' }).max(100),
}));

export const registrarEntrevistaSchema = z.object({
  fecha: z.iso.date({ error: 'Fecha de entrevista inválida' }),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'Hora inválida (HH:mm)' }),
  calendario: z.enum(['google', 'local'], { error: 'Calendario inválido' }),
  eventUrl: z.string().trim().url({ error: 'Enlace de calendario inválido' }).optional(),
  eventId: z.string().trim().max(500).optional(),
});
export type RegistrarEntrevista = z.infer<typeof registrarEntrevistaSchema>;

// Campos que el repositorio puede persistir además de los editables.
export type CambiosPersistidos = CambiosSolicitud & {
  estado?: EstadoSolicitud;
  etapaPlanner?: EtapaPlanner;
  fechaEntrevista?: string | null;
  horaEntrevista?: string | null;
  calendarioTipo?: 'teams' | 'google' | 'local' | null;
  calendarEventUrl?: string | null;
  googleEventId?: string | null;
  organizadorGoogleEventUrl?: string | null;
  organizadorGoogleEventId?: string | null;
};

export const filtrosSchema = z.object({
  ...paginacion,
  q: z.string().trim().max(120).optional(),
  estado: z.enum(ESTADOS_SOLICITUD).optional(),
  etapa: z.enum(ETAPAS_PLANNER).optional(),
  familia: z.enum(FAMILIAS_CARGO).optional(),
  responsableId: z.uuid().optional(),
  sinResponsable: z.enum(['true', 'false']).optional(),
  estancadas: z.enum(['true', 'false']).optional(),
  entrevista: z.enum(['hoy', 'proximos7']).optional(),
  confirmacion: z.enum(['pendiente', 'confirmada', 'rechazada', 'reagendar']).optional(),
  evaluacionPendiente: z.enum(['true']).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});
export type FiltrosSolicitud = z.infer<typeof filtrosSchema> & {
  // Solo lo aplica el controlador según el rol; no se acepta desde la URL.
  jefaturaId?: string;
};

export const asignarMasivoSchema = z
  .object({
    ids: z.array(z.uuid({ error: 'Solicitud inválida' })).min(1, { error: 'Selecciona al menos una solicitud' }).max(100),
    responsableId: z.uuid({ error: 'Evaluador inválido' }).optional(),
    rotacion: z.boolean().optional(),
  })
  .strict()
  .refine((d) => d.responsableId || d.rotacion, {
    error: 'Elige un evaluador o activa la rotación',
    path: ['responsableId'],
  });
export type AsignarMasivo = z.infer<typeof asignarMasivoSchema>;

// Transiciones manuales. Completar la evaluación deja la solicitud en
// Entrevista Realizada; el envío del informe la finaliza.
// una solicitud finalizada no se reabre.
export function transicionPermitida(desde: EstadoSolicitud, hasta: EstadoSolicitud): boolean {
  if (desde === 'Pendiente') return hasta === 'En proceso';
  if (desde === 'En proceso') return hasta === 'Pendiente';
  return false;
}
