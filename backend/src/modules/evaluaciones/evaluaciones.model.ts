// Modelo y validaciones de una evaluación psicolaboral (RF09).
import { z } from 'zod';

export const RESULTADOS_EVALUACION = ['Recomendado', 'Recomendado con observaciones', 'No recomendado'] as const;
export type ResultadoEvaluacion = (typeof RESULTADOS_EVALUACION)[number];

export const ESTADOS_EVALUACION = ['Borrador', 'Completada'] as const;
export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number];

export interface CompetenciaEvaluacion {
  competencia: string;
  nota: number;
  evidencia: string;
}

export interface Evaluacion {
  id: string;
  solicitudId: string;
  fechaEvaluacion: string; // YYYY-MM-DD
  resultado: ResultadoEvaluacion;
  observaciones: string;
  competencias: CompetenciaEvaluacion[];
  estado: EstadoEvaluacion;
  creadoEn: string;
  actualizadoEn: string;
}

const fechaEvaluacion = z.iso.date({ error: 'Fecha inválida' });
const resultado = z.enum(RESULTADOS_EVALUACION, { error: 'Selecciona un resultado válido' });
const estado = z.enum(ESTADOS_EVALUACION, { error: 'Selecciona un estado válido' });
const observaciones = z.string().trim().max(1000, { error: 'Máximo 1000 caracteres' });
const competencia = z.object({
  competencia: z.string().trim().min(2, { error: 'Indica la competencia' }).max(120),
  nota: z.number().int().min(1, { error: 'La nota mínima es 1' }).max(5, { error: 'La nota máxima es 5' }),
  evidencia: z.string().trim().max(1000, { error: 'Máximo 1000 caracteres' }).default(''),
}).strict();
const competencias = z.array(competencia).max(30).default([]).refine(
  (lista) => new Set(lista.map((c) => c.competencia.toLowerCase())).size === lista.length,
  { error: 'No repitas una competencia' },
);

export const crearEvaluacionSchema = z.object({
  solicitudId: z.uuid({ error: 'Selecciona una solicitud' }),
  fechaEvaluacion: fechaEvaluacion.optional(),
  resultado,
  observaciones: observaciones.default(''),
  competencias,
  estado: estado.default('Borrador'),
});
export type NuevaEvaluacion = z.infer<typeof crearEvaluacionSchema>;

export const actualizarEvaluacionSchema = z
  .object({ fechaEvaluacion, resultado, observaciones, competencias, estado })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { error: 'No hay cambios para guardar' });
export type CambiosEvaluacion = z.infer<typeof actualizarEvaluacionSchema>;

export const filtrosEvaluacionSchema = z.object({
  solicitudId: z.uuid({ error: 'Solicitud inválida' }).optional(),
});
export type FiltrosEvaluacion = z.infer<typeof filtrosEvaluacionSchema>;
