// Validaciones de los formularios (el backend vuelve a validar).
import { ESTADOS_EVALUACION, FAMILIAS_CARGO, RESULTADOS_EVALUACION } from './catalogos';
import type { FormularioEvaluacion, NuevaPostulacion, NuevaSolicitud, NuevoCandidato } from './types';

export type Errores<T> = Partial<Record<keyof T, string>>;

// Deja el teléfono en un formato legible. Acepta celular y fijos chilenos,
// con o sin +56 y con separadores.
export function normalizarTelefono(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '').replace(/^56/, '');
  if (!/^[2-9]\d{8}$/.test(digitos)) return telefono.trim();
  if (digitos[0] === '9') return `+56 9 ${digitos.slice(1, 5)} ${digitos.slice(5)}`;
  if (digitos[0] === '2') return `+56 2 ${digitos.slice(1, 5)} ${digitos.slice(5)}`;
  return `+56 ${digitos.slice(0, 2)} ${digitos.slice(2, 5)} ${digitos.slice(5)}`;
}

const TELEFONO = /^\+56 (?:9 \d{4} \d{4}|2 \d{4} \d{4}|[3-8]\d \d{3} \d{4})$/;
const ERROR_TELEFONO = 'Ingresa un teléfono chileno válido, por ejemplo +56 9 1234 5678';

export function validarCandidato(c: NuevoCandidato): Errores<NuevoCandidato> {
  const e: Errores<NuevoCandidato> = {};
  const nombre = c.nombre.trim();
  if (nombre.length < 3) e.nombre = 'El nombre debe tener al menos 3 caracteres';
  else if (nombre.length > 120) e.nombre = 'Máximo 120 caracteres';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo.trim())) e.correo = 'Ingresa un correo válido';

  if (!TELEFONO.test(normalizarTelefono(c.telefono))) e.telefono = ERROR_TELEFONO;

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
  if (!TELEFONO.test(normalizarTelefono(p.telefono))) e.telefono = ERROR_TELEFONO;
  if (p.cargo.trim().length < 2) e.cargo = 'Selecciona o escribe un cargo';
  if (!(FAMILIAS_CARGO as readonly string[]).includes(p.familia)) e.familia = 'Selecciona una familia de cargo';
  if (p.mensaje.length > 1000) e.mensaje = 'Máximo 1000 caracteres';
  if (!p.cvArchivo) e.cvArchivo = 'Adjunta tu CV en PDF o Word';
  else if (!/\.(pdf|docx?)$/i.test(p.cvArchivo.name)) e.cvArchivo = 'El CV debe ser PDF o Word';
  else if (p.cvArchivo.size > 5 * 1024 * 1024) e.cvArchivo = 'El CV no puede superar los 5 MB';
  if (!p.consentimiento) e.consentimiento = 'Debes confirmar que los datos son ficticios';
  return e;
}
