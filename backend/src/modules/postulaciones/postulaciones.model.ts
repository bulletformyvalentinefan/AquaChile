// Modelo y validaciones de una postulación recibida desde el portal público.
import { z } from 'zod';
import { FAMILIAS_CARGO } from '../../catalogos.js';
import { paginacion } from '../../paginacion.js';

export const ESTADOS_POSTULACION = ['Pendiente', 'Aceptada', 'Rechazada'] as const;
export type EstadoPostulacion = (typeof ESTADOS_POSTULACION)[number];

export interface Postulacion {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: string;
  requisicionId: string | null;
  requisicionTitulo: string | null;
  fuente: string;
  campana: string;
  respuestasFiltro: Record<string, boolean>;
  filtroEstado: 'pendiente' | 'cumple' | 'no_cumple';
  consentimientoVersion: string;
  motivoRechazo: string | null;
  mensaje: string;
  cvUrl: string | null;
  cvNombre: string | null;
  // Último responsable de la solicitud creada para este correo, si existe.
  responsableNombre?: string | null;
  // Solicitud creada al aceptar esta postulación (registrada en auditoría).
  solicitudId?: string | null;
  // Hay otra postulación pendiente o una solicitud vigente del mismo correo y cargo.
  posibleDuplicado?: boolean;
  estado: EstadoPostulacion;
  consentimientoEn: string;
  creadoEn: string;
  actualizadoEn: string;
}

const nombre = z.string().trim().min(3, { error: 'Ingresa tu nombre completo' }).max(120, { error: 'Máximo 120 caracteres' });
const correo = z.string().trim().toLowerCase().pipe(z.email({ error: 'Ingresa un correo válido' }));
const telefono = z
  .string()
  .trim()
  .regex(/^\+56 (?:9 \d{4} \d{4}|2 \d{4} \d{4}|[3-8]\d \d{3} \d{4})$/, { error: 'Usa un teléfono chileno válido' });
const cargo = z.string().trim().min(2, { error: 'Selecciona o escribe un cargo' }).max(120, { error: 'Máximo 120 caracteres' });
const familia = z.enum(FAMILIAS_CARGO, { error: 'Selecciona una familia de cargo válida' });
const mensaje = z.string().trim().max(1000, { error: 'Máximo 1000 caracteres' }).default('');
const MIMES_CV: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// El CV viaja como base64 en el mismo JSON; documentos.service valida formato y tamaño.
const cv = z
  .object({
    nombre: z.string().trim().min(1, { error: 'Adjunta tu CV' }).max(200, { error: 'Máximo 200 caracteres' }),
    base64: z.base64({ error: 'El archivo del CV no es válido' }),
  }, { error: 'Adjunta tu CV en PDF o Word' })
  .transform((v) => {
    const ext = v.nombre.slice(v.nombre.lastIndexOf('.')).toLowerCase();
    return {
      nombre: v.nombre,
      mime: MIMES_CV[ext] ?? 'application/octet-stream',
      contenido: Buffer.from(v.base64, 'base64'),
    };
  });

export const crearPostulacionSchema = z.object({
  nombre,
  correo,
  telefono,
  cargo,
  familia,
  requisicionId: z.uuid().optional(),
  fuente: z.string().trim().max(60).default('portal'),
  campana: z.string().trim().max(80).default(''),
  respuestasFiltro: z.record(z.string().max(40), z.boolean()).default({}),
  filtroEstado: z.enum(['pendiente', 'cumple', 'no_cumple']).optional(),
  consentimientoVersion: z.string().trim().max(20).default('v1'),
  mensaje,
  cv,
  consentimiento: z.literal(true, { error: 'Debes aceptar el tratamiento de tus datos' }),
  website: z.string().optional(),
});
export type NuevaPostulacion = z.infer<typeof crearPostulacionSchema>;

export const filtrosPostulacionSchema = z.object({
  ...paginacion,
  estado: z.enum(ESTADOS_POSTULACION).optional(),
});
export type FiltrosPostulacion = z.infer<typeof filtrosPostulacionSchema>;

export const aceptarPostulacionSchema = z.object({
  responsableId: z.uuid({ error: 'Selecciona un evaluador' }),
});

export const rechazarPostulacionSchema = z.object({
  motivo: z.string().trim().max(500, { error: 'Máximo 500 caracteres' }).optional(),
});
