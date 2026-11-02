import { z } from 'zod';

// Los repositorios aplican 200/0 cuando el consumidor omite estos campos.
export const paginacion = {
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(2147483647).optional(),
};
