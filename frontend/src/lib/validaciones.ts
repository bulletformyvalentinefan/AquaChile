// Validaciones del formulario de solicitud (el backend vuelve a validar).
import { FAMILIAS_CARGO } from './catalogos';
import type { NuevaSolicitud } from './types';

export type Errores<T> = Partial<Record<keyof T, string>>;

export function validarSolicitud(s: NuevaSolicitud): Errores<NuevaSolicitud> {
  const e: Errores<NuevaSolicitud> = {};
  if (!s.candidatoId) e.candidatoId = 'Selecciona un candidato';
  if (s.cargo.trim().length < 2) e.cargo = 'Ingresa el cargo';
  else if (s.cargo.trim().length > 120) e.cargo = 'Máximo 120 caracteres';
  if (!(FAMILIAS_CARGO as readonly string[]).includes(s.familia)) e.familia = 'Selecciona una familia de cargo';
  if (s.fechaSolicitud && !/^\d{4}-\d{2}-\d{2}$/.test(s.fechaSolicitud)) e.fechaSolicitud = 'Fecha inválida';
  if (s.observaciones.length > 1000) e.observaciones = 'Máximo 1000 caracteres';
  return e;
}

export function hoyIso(): string {
  return new Date().toISOString().slice(0, 10);
}
