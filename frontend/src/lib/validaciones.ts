// Validaciones de los formularios (el backend vuelve a validar).
import { ESTADOS_EVALUACION, FAMILIAS_CARGO, RESULTADOS_EVALUACION } from './catalogos';
import type { FormularioEvaluacion, NuevaSolicitud, NuevoCandidato } from './types';

export type Errores<T> = Partial<Record<keyof T, string>>;

export function validarCandidato(c: NuevoCandidato): Errores<NuevoCandidato> {
  const e: Errores<NuevoCandidato> = {};
  const nombre = c.nombre.trim();
  if (nombre.length < 3) e.nombre = 'El nombre debe tener al menos 3 caracteres';
  else if (nombre.length > 120) e.nombre = 'Máximo 120 caracteres';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo.trim())) e.correo = 'Ingresa un correo válido';

  if (!/^\+56 9 \d{4} \d{4}$/.test(c.telefono.trim())) e.telefono = 'Usa el formato +56 9 XXXX XXXX';

  const cargo = c.cargo.trim();
  if (cargo.length < 2) e.cargo = 'Ingresa el cargo';
  else if (cargo.length > 120) e.cargo = 'Máximo 120 caracteres';

  if (!(FAMILIAS_CARGO as readonly string[]).includes(c.familia)) e.familia = 'Selecciona una familia de cargo';
  return e;
}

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

export function validarEvaluacion(e: FormularioEvaluacion): Errores<FormularioEvaluacion> {
  const errores: Errores<FormularioEvaluacion> = {};
  if (!e.fechaEvaluacion) errores.fechaEvaluacion = 'Ingresa la fecha de evaluación';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fechaEvaluacion)) errores.fechaEvaluacion = 'Fecha inválida';
  if (!(RESULTADOS_EVALUACION as readonly string[]).includes(e.resultado)) errores.resultado = 'Selecciona un resultado';
  if (e.observaciones.length > 1000) errores.observaciones = 'Máximo 1000 caracteres';
  if (!(ESTADOS_EVALUACION as readonly string[]).includes(e.estado)) errores.estado = 'Selecciona un estado';
  return errores;
}
