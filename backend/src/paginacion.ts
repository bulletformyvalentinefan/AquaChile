import { z } from 'zod';

// Tope único de paginación para todos los listados.
export const LIMITE_MAX = 200;

// Los repositorios aplican 200/0 cuando el consumidor omite estos campos.
export const paginacion = {
  limit: z.coerce.number().int().min(1).max(LIMITE_MAX).optional(),
  offset: z.coerce.number().int().min(0).max(2147483647).optional(),
};
