// Modelo de S1: catálogos, perfiles de cargo y requisiciones.
import { z } from 'zod';
import { paginacion } from '../../paginacion.js';

export const ESTADOS_REQUISICION = ['borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada'] as const;
export type EstadoRequisicion = (typeof ESTADOS_REQUISICION)[number];

export const MODALIDADES_REQUISICION = ['presencial', 'hibrida', 'remota'] as const;
export type ModalidadRequisicion = (typeof MODALIDADES_REQUISICION)[number];

export interface Planta {
  id: string;
  nombre: string;
}

export interface Familia {
  id: string;
  nombre: string;
}

export interface Cargo {
  id: string;
  nombre: string;
  familia: string;
}

export interface PerfilCargo {
  id: string;
  cargoId: string;
  cargo: string;
  familia: string;
  version: number;
  estado: 'borrador' | 'aprobado' | 'archivado';
  descripcion: string;
  competencias: string[];
  tests: string[];
  preguntas: string[];
  aprobadoPor: string | null;
  aprobadoEn: string | null;
  creadoEn: string;
}

export interface FiltroRequisicion {
  id: string;
  pregunta: string;
  respuestaEsperada: boolean;
  excluyente: boolean;
}

export interface Requisicion {
  id: string;
  codigo: string;
  titulo: string;
  plantaId: string | null;
  plantaNombre: string | null;
  cargoId: string;
  cargo: string;
  familia: string;
  headcount: number;
  prioridad: 'baja' | 'normal' | 'alta';
  fechaRequerida: string | null;
  estado: EstadoRequisicion;
  solicitanteId: string;
  solicitanteNombre: string | null;
  analistaId: string | null;
  analistaNombre: string | null;
  descripcion: string;
  ubicacion: string;
  modalidad: ModalidadRequisicion;
  funciones: string;
  requisitos: string;
  beneficios: string;
  sueldoRango: string;
  fechaPublicacion: string | null;
  filtros: FiltroRequisicion[];
  motivoRechazo: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export const crearPerfilSchema = z.object({
  cargoId: z.uuid().optional(),
  cargo: z.string().trim().min(2, { error: 'Ingresa el cargo' }).max(120),
  familia: z.string().trim().min(2, { error: 'Selecciona una familia' }).max(120),
  descripcion: z.string().trim().max(2000).default(''),
  competencias: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  tests: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  preguntas: z.array(z.string().trim().min(1).max(500)).max(50).default([]),
});
export type NuevoPerfil = z.infer<typeof crearPerfilSchema>;

export const crearRequisicionSchema = z.object({
  titulo: z.string().trim().min(3, { error: 'Ingresa un título' }).max(160),
  plantaId: z.uuid().nullable().optional(),
  cargo: z.string().trim().min(2, { error: 'Ingresa el cargo' }).max(120),
  familia: z.string().trim().min(2, { error: 'Selecciona una familia' }).max(120),
  headcount: z.coerce.number().int().positive().max(100).default(1),
  prioridad: z.enum(['baja', 'normal', 'alta']).default('normal'),
  fechaRequerida: z.iso.date().nullable().optional(),
  descripcion: z.string().trim().max(2000).default(''),
  ubicacion: z.string().trim().max(160).default(''),
  modalidad: z.enum(MODALIDADES_REQUISICION).default('presencial'),
  funciones: z.string().trim().max(4000).default(''),
  requisitos: z.string().trim().max(4000).default(''),
  beneficios: z.string().trim().max(4000).default(''),
  sueldoRango: z.string().trim().max(160).default(''),
  analistaId: z.uuid().nullable().optional(),
  filtros: z.array(z.object({
    id: z.string().trim().min(1).max(40),
    pregunta: z.string().trim().min(3, { error: 'Escribe la pregunta' }).max(300),
    respuestaEsperada: z.boolean(),
    excluyente: z.boolean().default(true),
  }).strict()).max(10).default([]),
});
export type NuevaRequisicion = z.infer<typeof crearRequisicionSchema>;

export const filtrosRequisicionSchema = z.object({
  ...paginacion,
  q: z.string().trim().max(120).optional(),
  estado: z.enum(ESTADOS_REQUISICION).optional(),
  familia: z.string().trim().max(120).optional(),
});
export type FiltrosRequisicion = z.infer<typeof filtrosRequisicionSchema>;

export const decisionSchema = z.object({
  comentario: z.string().trim().max(500).default(''),
});
export type Decision = z.infer<typeof decisionSchema>;
