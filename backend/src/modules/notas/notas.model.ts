// Notas de seguimiento por solicitud. Se guardan en MongoDB como documentos.
import { z } from 'zod';

export interface Nota {
  id: string;
  solicitudId: string;
  autorId: string;
  autorNombre: string;
  texto: string;
  etiquetas: string[];
  creadoEn: string;
  actualizadoEn: string;
}

const etiquetas = z
  .array(z.string().trim().toLowerCase().min(1).max(30))
  .max(8, 'Máximo 8 etiquetas')
  .default([])
  .transform((lista) => [...new Set(lista)]);

export const crearNotaSchema = z.object({
  solicitudId: z.uuid(),
  texto: z.string().trim().min(3, 'La nota debe tener al menos 3 caracteres').max(1000),
  etiquetas,
});

export const actualizarNotaSchema = z
  .object({ texto: z.string().trim().min(3).max(1000), etiquetas })
  .partial()
  .refine((v) => v.texto !== undefined || v.etiquetas !== undefined, { error: 'Indica texto o etiquetas' });

export type NuevaNota = Pick<Nota, 'solicitudId' | 'autorId' | 'autorNombre' | 'texto' | 'etiquetas'>;
export type CambiosNota = Partial<Pick<Nota, 'texto' | 'etiquetas'>>;
