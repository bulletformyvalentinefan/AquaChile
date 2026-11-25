// Modelo y validaciones de un candidato (RF02, RF03).
import { z } from 'zod';
import { FAMILIAS_CARGO } from '../../catalogos.js';
import { paginacion } from '../../paginacion.js';

export interface Candidato {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string; // cargo al que postula
  familia: string;
  tags: string[];
  creadoEn: string;
  actualizadoEn: string;
}

const nombre = z
  .string()
  .trim()
  .min(3, { error: 'El nombre debe tener al menos 3 caracteres' })
  .max(120, { error: 'Máximo 120 caracteres' });
const correo = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Ingresa un correo válido' }));
const telefono = z
  .string()
  .trim()
  .regex(/^\+56 (?:9 \d{4} \d{4}|2 \d{4} \d{4}|[3-8]\d \d{3} \d{4})$/, { error: 'Usa un teléfono chileno válido' });
const cargo = z.string().trim().min(2, { error: 'Ingresa el cargo' }).max(120, { error: 'Máximo 120 caracteres' });
const familia = z.enum(FAMILIAS_CARGO, { error: 'Selecciona una familia de cargo válida' });
const tags = z.array(z.string().trim().min(1).max(40)).max(20)
  .transform((lista) => [...new Set(lista.map((t) => t.toLowerCase()))])
  .default([]);

export const crearCandidatoSchema = z.object({ nombre, correo, telefono, cargo, familia, tags });
export type NuevoCandidato = z.infer<typeof crearCandidatoSchema>;

export const actualizarCandidatoSchema = crearCandidatoSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { error: 'No hay cambios para guardar' });
export type CambiosCandidato = z.infer<typeof actualizarCandidatoSchema>;

export const filtrosCandidatosSchema = z.object({
  ...paginacion,
  q: z.string().trim().max(120, { error: 'Máximo 120 caracteres' }).optional(),
  tag: z.string().trim().max(40).optional(),
});
export type FiltrosCandidato = z.infer<typeof filtrosCandidatosSchema>;
