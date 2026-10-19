// Lógica pura y testeable (sin DOM ni red).
// Diseñada para los 10 specs Jasmine+Karma de docs/COBERTURA_TESTING.md.
// Cada función es importable por separado en frontend/src/test/*.spec.js.

import type {
  Categoria,
  EstadoFlujo,
  Evaluacion,
  EstadoPostulacion,
  Metricas,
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
export function registrarIntento(intentosPrevios: number[], ahoraMs: number): {
  permitido: boolean;
  bloqueo24h: boolean;
  intentos: number[];
} {
  const ventana = intentosPrevios.filter((t) => ahoraMs - t < 3_600_000);
  if (ventana.length >= 10) return { permitido: false, bloqueo24h: true, intentos: ventana };
  if (ventana.length >= RATE_LIMITE_HORA)
    return { permitido: false, bloqueo24h: false, intentos: ventana };
  return { permitido: true, bloqueo24h: false, intentos: [...ventana, ahoraMs] };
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
): { postulacion: PostulacionPublica; solicitudParcial: { id: string; nombre: string; familia: string } } {
  return {
    postulacion: { ...p, estado: 'ACEPTADA', decidedBy: actor, decidedAt: ahoraISO },
    solicitudParcial: { id: nuevoId, nombre: p.nombreCompleto, familia: p.familiaCargo },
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
  cv: string | File | null;
  descriptor: string | File | null;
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

// --- Planner: espejo de domain.ValidarTransicion (la API decide igual) ---
const TRANSICIONES: Partial<Record<EstadoFlujo, Partial<Record<EstadoFlujo, Rol[]>>>> = {
  'Evaluación Recibida': { 'Entrevista Agendada': ['analista', 'evaluador', 'admin'] },
  'Entrevista Agendada': { 'Entrevista Realizada': ['evaluador', 'admin'] },
};

/**
 * Indica si el rol puede mover la tarjeta. Solo para la interfaz: el servidor
 * vuelve a validar. Informe enviado no se alcanza arrastrando: se aprueba el
 * informe desde el detalle.
 */
export function puedeMover(rol: Rol, actual: EstadoFlujo, destino: EstadoFlujo): { ok: boolean; error?: string } {
  if (actual === destino) return { ok: false };
  if (destino === 'Informe enviado') return { ok: false, error: 'El informe se envía al aprobarlo desde el detalle.' };
  const roles = TRANSICIONES[actual]?.[destino];
  if (!roles) return { ok: false, error: 'Solo se avanza un paso a la vez.' };
  if (!roles.includes(rol)) return { ok: false, error: 'Tu rol no puede hacer ese cambio de estado.' };
  return { ok: true };
}

// --- MET: métricas calculadas sobre datos, nunca cifras fijas (REQ-MET-01) ---
function contar(claves: string[]): [string, number][] {
  const mapa = new Map<string, number>();
  for (const clave of claves) mapa.set(clave, (mapa.get(clave) ?? 0) + 1);
  return [...mapa.entries()];
}

export function calcularMetricas(lista: Solicitud[]): Metricas {
  const porCategoria = contar(lista.map((s) => s.categoria || 'Sin categoría'))
    .map(([categoria, cantidad]) => ({ categoria, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad);
  const porFamiliaOrigen = contar(lista.map((s) => `${s.familia}|${s.origen}`))
    .map(([clave, cantidad]) => {
      const [familia, origen] = clave.split('|');
      return { familia, origen, cantidad };
    })
    .sort((a, b) => b.cantidad - a.cantidad || a.familia.localeCompare(b.familia));
  const porReclutador = contar(lista.map((s) => s.reclutador))
    .map(([reclutador, cantidad]) => ({ reclutador, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad);
  const porMes = contar(lista.filter((s) => s.mes).map((s) => s.mes))
    .map(([mes, cantidad]) => ({ mes, cantidad }))
    .sort((a, b) => a.mes.localeCompare(b.mes));

  const tiempos = lista
    .filter((s) => s.fechaEnvio && s.fechaSol)
    .map((s) => (Date.parse(s.fechaEnvio) - Date.parse(s.fechaSol)) / 86_400_000)
    .filter((dias) => Number.isFinite(dias));
  const timing = tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : null;

  return {
    total: lista.length,
    por_categoria: porCategoria,
    por_familia_origen: porFamiliaOrigen,
    por_reclutador: porReclutador,
    por_mes: porMes,
    timing_promedio_dias: timing,
  };
}

/** Cantidad de una categoría dentro de las métricas (0 si no aparece). */
export function cantidadCategoria(metricas: Metricas, categoria: string): number {
  return metricas.por_categoria.find((c) => c.categoria === categoria)?.cantidad ?? 0;
}

// --- CSV: escape y anti-inyección de fórmulas (OWASP CSV Injection) ---
export function celdaCSV(valor: string): string {
  let texto = valor ?? '';
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  if (/[";\n\r]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

/** CSV con BOM (Excel reconoce UTF-8) y ';' como separador (Excel es-CL). */
export function generarCSV(filas: string[][]): string {
  return '﻿' + filas.map((fila) => fila.map(celdaCSV).join(';')).join('\r\n');
}

// --- Fechas para la interfaz ---
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-10" o "2026-10-19" → "octubre 2026". */
export function mesLegible(fecha: string): string {
  const coincidencia = /^(\d{4})-(\d{2})/.exec(fecha ?? '');
  if (!coincidencia) return fecha ?? '';
  const nombre = MESES[Number(coincidencia[2]) - 1];
  return nombre ? `${nombre} ${coincidencia[1]}` : fecha;
}

/** Fecha/hora ISO → fecha y hora cortas en es-CL, o '' si no hay. */
export function fechaHoraLegible(iso: string): string {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

/** ISO → valor de un <input type="datetime-local"> en hora local. */
export function aInputLocal(iso: string): string {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Valor de <input type="datetime-local"> → ISO UTC (RFC 3339), o ''. */
export function desdeInputLocal(valor: string): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? '' : fecha.toISOString();
}

// --- SEG: informe de selección ---
/** Borrador vacío con las competencias del catálogo en 3. */
export function evaluacionVacia(competencias: string[]): Evaluacion {
  return {
    notas: '',
    competencias: competencias.map((competencia) => ({ competencia, puntaje: 3 })),
    evidencia: '',
    sintesis: '',
    fortalezas: '',
    brechas: '',
    ajuste: '',
    categoria: '',
    estado: 'borrador',
    updatedAt: '',
  };
}
