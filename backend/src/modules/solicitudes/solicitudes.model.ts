// Modelo y validaciones de una solicitud de evaluación (RF04 a RF08).
import { z } from 'zod';
import { ESTADOS_SOLICITUD, FAMILIAS_CARGO, type EstadoSolicitud } from '../../catalogos.js';
import { paginacion } from '../../paginacion.js';

export interface Solicitud {
  id: string;
  candidatoId: string;
  candidatoNombre: string;
  cargo: string;
  familia: string;
  fechaSolicitud: string; // YYYY-MM-DD
  estado: EstadoSolicitud;
  responsableId: string | null;
  responsableNombre: string | null;
  observaciones: string;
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
  .object({ cargo, familia, responsableId, observaciones })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { error: 'No hay cambios para guardar' });
export type CambiosSolicitud = z.infer<typeof actualizarSolicitudSchema>;

export const cambiarEstadoSchema = z.object({
  estado: z.enum(ESTADOS_SOLICITUD, { error: 'Estado inválido' }),
});

export const filtrosSchema = z.object({
  ...paginacion,
  q: z.string().trim().max(120).optional(),
  estado: z.enum(ESTADOS_SOLICITUD).optional(),
  familia: z.enum(FAMILIAS_CARGO).optional(),
  responsableId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});
export type FiltrosSolicitud = z.infer<typeof filtrosSchema>;

// Flujo: Pendiente → En proceso → Finalizada. Se avanza de a un paso y una
// solicitud finalizada no se reabre. Desde "En proceso" se puede volver a "Pendiente".
export function transicionPermitida(desde: EstadoSolicitud, hasta: EstadoSolicitud): boolean {
  if (desde === 'Pendiente') return hasta === 'En proceso';
  if (desde === 'En proceso') return hasta === 'Finalizada' || hasta === 'Pendiente';
  return false;
}
