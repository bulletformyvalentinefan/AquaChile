// Avisos internos de la campanita y preferencias de notificación por usuario.
import { z } from 'zod';

export interface Aviso {
  id: string;
  usuarioId: string;
  tipo: string;
  titulo: string;
  cuerpo: string;
  enlace: string | null;
  leida: boolean;
  clave: string | null;
  creadoEn: string;
}

export interface NuevoAviso {
  usuarioId: string;
  tipo: string;
  titulo: string;
  cuerpo?: string;
  enlace?: string | null;
  clave?: string | null;
}

export interface PreferenciasAviso {
  campanita: boolean;
  correo: boolean;
  correoDestino: string | null;
}

export const preferenciasAvisoSchema = z.object({
  campanita: z.boolean(),
  correo: z.boolean(),
  correoDestino: z.union([z.email(), z.literal(''), z.null()]).optional(),
});
