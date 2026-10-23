// Lógica pura y testeable (sin DOM ni red).
// Diseñada para los 10 specs Jasmine+Karma de docs/COBERTURA_TESTING.md.
// Cada función es importable por separado en frontend/src/test/*.spec.js.

import type {
  Categoria,
  EstadoPostulacion,
  Origen,
  PostulacionPublica,
  Rol,
  Solicitud,
} from './types';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
const TTL_DIAS = 15;
const RATE_LIMITE_HORA = 5;

// --- PUB-01: validación archivo (RF-PUB-01) ---
export function validarArchivoCV(nombre: string, bytes: number, mime: string): string | null {
  if (!/\.(pdf|doc|docx)$/i.test(nombre)) return 'Solo se acepta PDF, DOC o DOCX.';
  const okMime = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (mime && !okMime.includes(mime)) return 'Tipo de archivo no permitido.';
  if (bytes > MAX_CV_BYTES) return 'El CV supera el máximo de 5MB.';
  if (bytes <= 0) return 'Archivo vacío.';
  return null;
}

export function validarPostulacion(input: {
  nombre: string;
  correo: string;
  familia: string;
  consentimiento: boolean;
  archivoError: string | null;
}): string[] {
  const errores: string[] = [];
  if (input.nombre.trim().length < 3) errores.push('Nombre incompleto.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.correo.trim())) errores.push('Correo inválido.');
  if (!input.familia) errores.push('Familia de cargo requerida.');
  if (!input.consentimiento) errores.push('Consentimiento obligatorio.');
  if (input.archivoError) errores.push(input.archivoError);
  return errores;
}

// --- PUB-02: anti-abuso (RF-PUB-02). Memoria + timestamps, testeable con reloj inyectado ---
export function registrarIntento(intentosPrevios: number[], ahoraMs: number, bloqueadoHasta = 0): {
  permitido: boolean;
  bloqueo24h: boolean;
  intentos: number[];
  bloqueadoHasta: number;
} {
  if (ahoraMs < bloqueadoHasta) return { permitido: false, bloqueo24h: true, intentos: intentosPrevios, bloqueadoHasta };
  // Tambien contamos los intentos rechazados, si no nunca llegamos al bloqueo.
  const ventana = [...intentosPrevios.filter((t) => ahoraMs - t < 3_600_000), ahoraMs];
  if (ventana.length >= 10) return { permitido: false, bloqueo24h: true, intentos: ventana, bloqueadoHasta: ahoraMs + 86_400_000 };
  return { permitido: ventana.length <= RATE_LIMITE_HORA, bloqueo24h: false, intentos: ventana, bloqueadoHasta: 0 };
}

// --- PUB-03: TTL 15 días con anonimización (RF-PUB-03). Comparación en UTC ISO ---
export function transicionTTL(p: PostulacionPublica, ahoraISO: string): PostulacionPublica {
  if (p.estado !== 'PENDIENTE') return p;
  if (ahoraISO <= p.expiresAt) return p;
  const parcial = p.nombreCompleto.slice(0, 2) + '***';
  return { ...p, estado: 'EXPIRADA' as EstadoPostulacion, nombreCompleto: parcial, cvRef: null };
}

export function crearExpiracion(createdAtISO: string): string {
  const d = new Date(createdAtISO);
  d.setUTCDate(d.getUTCDate() + TTL_DIAS);
  return d.toISOString();
}

// --- TRI-01 / TRI-02: triaje (RF-TRI-02/03) ---
export function aceptarPostulacion(
  p: PostulacionPublica,
  actor: string,
  ahoraISO: string,
  nuevoId: string,
): { postulacion: PostulacionPublica; solicitud: Solicitud } {
  return {
    postulacion: { ...p, estado: 'ACEPTADA', decidedBy: actor, decidedAt: ahoraISO },
    // Solo precargamos lo que sabemos. El resto se completa en la demo.
    solicitud: {
      id: nuevoId, nombre: p.nombreCompleto, familia: p.familiaCargo,
      cargo: p.cargoInteres, analista: actor, reclutador: 'Por asignar',
      origen: 'EXTERNO', ubicacion: 'Por definir', requiereRef: 'NO', ceco: '',
      cv: p.cvRef ?? '', descriptor: '', aspectos: '', referido: 'NO',
      mes: ahoraISO.slice(0, 7), fechaSol: ahoraISO.slice(0, 10),
      fechaEntrev: '', fechaEnvio: '', categoria: '', ajuste: '',
      estado: 'Evaluación Recibida', notas: '', scores: [], evidencia: '',
      sintesis: '', fortalezas: '', brechas: '',
    },
  };
}

export function rechazarPostulacion(
  p: PostulacionPublica,
  motivo: string,
  actor: string,
  ahoraISO: string,
): { ok: boolean; error?: string; postulacion?: PostulacionPublica } {
  if (!motivo) return { ok: false, error: 'Motivo de lista cerrada requerido.' };
  return {
    ok: true,
    postulacion: { ...p, estado: 'RECHAZADA', motivoRechazo: motivo, decidedBy: actor, decidedAt: ahoraISO },
  };
}

// --- SOL: reglas 12 campos (RF-SOL-02) ---
export function validarSolicitud12(s: {
  origen: Origen | '';
  referido: string;
  cv: string;
  descriptor: string;
}): string | null {
  if (s.origen === 'INTERNO' && s.referido === 'SÍ') return 'Referido solo aplica a externos.';
  if (!s.cv) return 'CV obligatorio.';
  if (!s.descriptor) return 'Descriptor obligatorio.';
  return null;
}

export function carpetaDestino(analista: string, mes: string, nombre: string, cargo: string): string {
  return `Reclutamiento / ${analista} / ${mes} / ${nombre || 'Nombre'} - ${cargo || 'Cargo'}`;
}

// --- SEG: planner + informe (RF-SEG-01/04) ---
export function moverEstado(actual: string, destino: string): { estado: string; cierraInforme: boolean } {
  return { estado: destino, cierraInforme: destino === 'Informe enviado' && actual !== destino };
}

export function puedeAprobar(rol: Rol, categoria: Categoria): { ok: boolean; error?: string } {
  if (rol !== 'evaluador' && rol !== 'admin') return { ok: false, error: 'Solo el evaluador aprueba.' };
  if (!categoria) return { ok: false, error: 'Falta categoría final (pestaña Informe).' };
  return { ok: true };
}

// --- Roles (SEG-03) ---
export function canEdit(rol: Rol): boolean {
  return rol === 'analista' || rol === 'evaluador' || rol === 'admin';
}
export function canApprove(rol: Rol): boolean {
  return rol === 'evaluador' || rol === 'admin';
}

// --- Filtros bandeja (SOL-01) ---
export function filtrarSolicitudes(
  list: Solicitud[],
  f: { q: string; familia: string; estado: string; reclutador: string; categoria: string },
): Solicitud[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (d) =>
      (!q || `${d.nombre} ${d.cargo} ${d.reclutador}`.toLowerCase().includes(q)) &&
      (!f.familia || d.familia === f.familia) &&
      (!f.estado || d.estado === f.estado) &&
      (!f.reclutador || d.reclutador === f.reclutador) &&
      (!f.categoria || (f.categoria === '__empty' ? !d.categoria : d.categoria === f.categoria)),
  );
}
