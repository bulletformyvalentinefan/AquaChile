// Modelo y validaciones de una evaluación psicolaboral (RF09).
import { z } from 'zod';

export const RESULTADOS_EVALUACION = ['Recomendado', 'Recomendado con observaciones', 'No recomendado'] as const;
export type ResultadoEvaluacion = (typeof RESULTADOS_EVALUACION)[number];

export const ESTADOS_EVALUACION = ['Borrador', 'Completada'] as const;
export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number];

export interface Evaluacion {
  id: string;
  solicitudId: string;
  fechaEvaluacion: string; // YYYY-MM-DD
  resultado: ResultadoEvaluacion;
  observaciones: string;
  estado: EstadoEvaluacion;
  creadoEn: string;
  actualizadoEn: string;
}

const fechaEvaluacion = z.iso.date({ error: 'Fecha inválida' });
const resultado = z.enum(RESULTADOS_EVALUACION, { error: 'Selecciona un resultado válido' });
const estado = z.enum(ESTADOS_EVALUACION, { error: 'Selecciona un estado válido' });
const observaciones = z.string().trim().max(1000, { error: 'Máximo 1000 caracteres' });

export const crearEvaluacionSchema = z.object({
  solicitudId: z.uuid({ error: 'Selecciona una solicitud' }),
  fechaEvaluacion: fechaEvaluacion.optional(),
  resultado,
  observaciones: observaciones.default(''),
  estado: estado.default('Borrador'),
});
export type NuevaEvaluacion = z.infer<typeof crearEvaluacionSchema>;

export const actualizarEvaluacionSchema = z
  .object({ fechaEvaluacion, resultado, observaciones, estado })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { error: 'No hay cambios para guardar' });
export type CambiosEvaluacion = z.infer<typeof actualizarEvaluacionSchema>;

export const filtrosEvaluacionSchema = z.object({
  solicitudId: z.uuid({ error: 'Solicitud inválida' }).optional(),
});
export type FiltrosEvaluacion = z.infer<typeof filtrosEvaluacionSchema>;
