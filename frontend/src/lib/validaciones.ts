// Validaciones de los formularios (el backend vuelve a validar).
import { ESTADOS_EVALUACION, FAMILIAS_CARGO, RESULTADOS_EVALUACION } from './catalogos';
import type { FormularioEvaluacion, NuevaPostulacion, NuevaSolicitud, NuevoCandidato } from './types';

export type Errores<T> = Partial<Record<keyof T, string>>;

export function normalizarTelefono(telefono: string): string {
  return telefono.replace(/\s/g, '').replace(/^(\+56)(9)(\d{4})(\d{4})$/, '$1 $2 $3 $4');
}

export function validarCandidato(c: NuevoCandidato): Errores<NuevoCandidato> {
  const e: Errores<NuevoCandidato> = {};
  const nombre = c.nombre.trim();
  if (nombre.length < 3) e.nombre = 'El nombre debe tener al menos 3 caracteres';
  else if (nombre.length > 120) e.nombre = 'Máximo 120 caracteres';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo.trim())) e.correo = 'Ingresa un correo válido';

  if (!/^\+56 9 \d{4} \d{4}$/.test(normalizarTelefono(c.telefono))) e.telefono = 'Ingresa un celular chileno válido: +56912345678 o +56 9 1234 5678';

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
  if (s.observaciones.length > 2000) e.observaciones = 'Máximo 2000 caracteres';
  return e;
}

export function hoyIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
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

export function validarPostulacion(p: NuevaPostulacion): Errores<NuevaPostulacion> {
  const e: Errores<NuevaPostulacion> = {};
  if (p.nombre.trim().length < 3) e.nombre = 'Ingresa tu nombre completo';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.correo.trim())) e.correo = 'Ingresa un correo válido';
  if (!/^\+56 9 \d{4} \d{4}$/.test(normalizarTelefono(p.telefono))) e.telefono = 'Ingresa un celular chileno válido: +56912345678 o +56 9 1234 5678';
  if (p.cargo.trim().length < 2) e.cargo = 'Selecciona o escribe un cargo';
  if (!(FAMILIAS_CARGO as readonly string[]).includes(p.familia)) e.familia = 'Selecciona una familia de cargo';
  if (p.mensaje.length > 1000) e.mensaje = 'Máximo 1000 caracteres';
  if (!p.cvArchivo) e.cvArchivo = 'Adjunta tu CV en PDF';
  else if (!/\.pdf$/i.test(p.cvArchivo.name)) e.cvArchivo = 'El CV debe ser un PDF';
  else if (p.cvArchivo.size > 5 * 1024 * 1024) e.cvArchivo = 'El CV no puede superar los 5 MB';
  if (!p.consentimiento) e.consentimiento = 'Debes aceptar el tratamiento de tus datos';
  return e;
}
