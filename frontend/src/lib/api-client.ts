// Capa de datos. Contrato documentado en docs/ARQUITECTURA.md §4.
//
// El frontend NO consulta Supabase directamente: pide los datos a la API Go
// (REQ-FE-01). El backend resuelve el rol de la sesión y devuelve solo lo
// que ese rol puede ver, así que aquí no hay filtros por usuario.
//
// En modo "fixtures" se mantienen los datos de demostración para trabajar sin
// backend; en modo "api" manda la respuesta del servidor, incluso si viene
// vacía (REQ-FE-02, REQ-QA-07).

import { seedPostulaciones, seedSolicitudes } from './fixtures';
import { METRICAS_755 } from './constants';
import type { ClienteBackend, Envoltura } from './backend';
import type { PostulacionPublica, Solicitud, Rol } from './types';

export interface Perfil {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  permisos: string[];
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function lista<T>(value: unknown): T[] {
  if (!record(value) || !Array.isArray(value.data) || value.data.some((row) => !record(row) || typeof row.id !== 'string' || !row.id)) {
    throw new Error('Respuesta de lista invalida.');
  }
  return value.data as T[];
}

// Mapeo enum BD (Evaluacion_Recibida) → etiqueta UI (ERS §4.4)
const ESTADO_DB_A_UI: Record<string, Solicitud['estado']> = {
  Evaluacion_Recibida: 'Evaluación Recibida',
  Entrevista_Agendada: 'Entrevista Agendada',
  Entrevista_Realizada: 'Entrevista Realizada',
  Informe_Enviado: 'Informe enviado',
};

const CATEGORIA_DB_A_UI: Record<string, Solicitud['categoria']> = {
  Recomendado: 'Recomendado',
  'Recomendado con observaciones': 'Recomendado con observaciones',
  'No recomendado': 'No recomendado',
};

const ESTADO_POSTULACION_DB: Record<string, PostulacionPublica['estado']> = {
  PENDIENTE: 'PENDIENTE',
  ACEPTADA: 'ACEPTADA',
  RECHAZADA: 'RECHAZADA',
  EXPIRADA: 'EXPIRADA',
};

/** Fila de solicitud tal como la devuelve la API Go. */
interface FilaSolicitud {
  id: string;
  nombre: string;
  reclutador: string;
  analista_id: string | null;
  evaluador_id: string | null;
  origen: string;
  familia: string;
  cargo: string;
  ubicacion: string;
  unidad: string;
  ceco: string;
  requiere_referencias: boolean;
  referido: boolean;
  aspectos: string;
  documento_ref: string;
  estado: string;
  fecha_solicitud: string;
  fecha_entrevista: string | null;
  fecha_envio: string | null;
  categoria: string;
  ajuste: string;
}

/** Fila de postulación tal como la devuelve la API Go. */
interface FilaPostulacion {
  id: string;
  nombre_completo: string;
  cargo_interes: string;
  familia_cargo: string;
  cv_ref: string | null;
  estado: string;
  motivo_rechazo: string;
  created_at: string;
  expires_at: string;
}

/** Métricas agregadas por la API Go. */
export interface MetricasApi {
  total: number;
  por_categoria: { categoria: string; cantidad: number }[];
  por_familia_origen: { familia: string; origen: string; cantidad: number }[];
  por_reclutador: { reclutador: string; cantidad: number }[];
  por_mes: { mes: string; cantidad: number }[];
  timing_promedio_dias: number | null;
}

function mapSolicitud(fila: FilaSolicitud): Solicitud {
  return {
    id: String(fila.id),
    nombre: String(fila.nombre ?? ''),
    reclutador: String(fila.reclutador ?? ''),
    analista: String(fila.analista_id ?? ''),
    origen: (fila.origen as Solicitud['origen']) ?? 'EXTERNO',
    familia: String(fila.familia ?? ''),
    cargo: String(fila.cargo ?? ''),
    ubicacion: String(fila.ubicacion ?? ''),
    requiereRef: fila.requiere_referencias ? 'SÍ' : 'NO',
    ceco: String(fila.ceco ?? ''),
    cv: String(fila.documento_ref ?? ''),
    descriptor: '',
    aspectos: String(fila.aspectos ?? ''),
    referido: fila.referido ? 'SÍ' : 'NO',
    mes: String(fila.fecha_solicitud ?? '').slice(0, 7),
    fechaSol: String(fila.fecha_solicitud ?? ''),
    fechaEntrev: String(fila.fecha_entrevista ?? ''),
    fechaEnvio: String(fila.fecha_envio ?? ''),
    categoria: CATEGORIA_DB_A_UI[fila.categoria] ?? '',
    ajuste: (fila.ajuste as Solicitud['ajuste']) ?? '',
    estado: ESTADO_DB_A_UI[fila.estado] ?? 'Evaluación Recibida',
    notas: '',
    scores: [3, 3, 3, 3, 3],
    evidencia: '',
    sintesis: '',
    fortalezas: '',
    brechas: '',
  };
}

function mapPostulacion(fila: FilaPostulacion): PostulacionPublica {
  return {
    id: String(fila.id),
    nombreCompleto: String(fila.nombre_completo ?? ''),
    // La API nunca devuelve los hashes de correo ni IP.
    correoHash: '',
    cargoInteres: String(fila.cargo_interes ?? ''),
    familiaCargo: String(fila.familia_cargo ?? ''),
    cvRef: fila.cv_ref ?? null,
    estado: ESTADO_POSTULACION_DB[fila.estado] ?? 'PENDIENTE',
    motivoRechazo: String(fila.motivo_rechazo ?? ''),
    ipHash: '',
    createdAt: String(fila.created_at ?? ''),
    expiresAt: String(fila.expires_at ?? ''),
    decidedBy: '',
    decidedAt: '',
  };
}

/**
 * Crea la capa de datos.
 *
 * @param cliente cliente de la API Go; si es null se usan los fixtures de
 *   demostración (modo offline, sin backend).
 */
export function createApi(cliente: ClienteBackend | null) {
  async function fetchSolicitudes(): Promise<Solicitud[]> {
    if (!cliente) return seedSolicitudes();
    const envoltura = await cliente.get<Envoltura<FilaSolicitud[]>>('/api/solicitudes', { perPage: 100 });
    const filas = lista<FilaSolicitud>(envoltura);
    return filas.map(mapSolicitud);
  }

  async function fetchPostulaciones(): Promise<PostulacionPublica[]> {
    if (!cliente) return seedPostulaciones();
    const envoltura = await cliente.get<Envoltura<FilaPostulacion[]>>('/api/postulaciones', { perPage: 100 });
    const filas = lista<FilaPostulacion>(envoltura);
    return filas.map(mapPostulacion);
  }

  async function fetchMetricas(): Promise<typeof METRICAS_755 | MetricasApi> {
    if (!cliente) return METRICAS_755;
    const envoltura = await cliente.get<Envoltura<MetricasApi>>('/api/metricas');
    const data = envoltura?.data;
    const numero = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    const grupos = { por_categoria: ['categoria'], por_familia_origen: ['familia', 'origen'], por_reclutador: ['reclutador'], por_mes: ['mes'] };
    if (!record(data) || !numero(data.total) || !(data.timing_promedio_dias === null || numero(data.timing_promedio_dias)) ||
      Object.entries(grupos).some(([key, labels]) => !Array.isArray(data[key]) || data[key].some((row: unknown) => !record(row) || !numero(row.cantidad) || labels.some((label) => typeof row[label] !== 'string')))) {
      throw new Error('Respuesta de metricas invalida.');
    }
    return data;
  }

  async function fetchPerfil(): Promise<Perfil> {
    if (!cliente) throw new Error('El perfil requiere una sesion real.');
    const data = await cliente.get<Perfil>('/api/me');
    if (!record(data) || typeof data.id !== 'string' || !data.id || typeof data.nombre !== 'string' || typeof data.email !== 'string' ||
      !['admin', 'analista', 'evaluador', 'jefatura'].includes(data.rol) || !Array.isArray(data.permisos) || data.permisos.some((p) => typeof p !== 'string')) {
      throw new Error('Respuesta de perfil invalida.');
    }
    return data;
  }

  async function enviarPostulacion(payload: {
    nombreCompleto: string;
    correo: string;
    cargoInteres: string;
    familiaCargo: string;
    consentimiento: boolean;
  }): Promise<{ ok: boolean; id?: string }> {
    if (!cliente) return { ok: true };
    const cuerpo = new FormData();
    cuerpo.append('nombre_completo', payload.nombreCompleto);
    cuerpo.append('correo', payload.correo);
    cuerpo.append('cargo_interes', payload.cargoInteres);
    cuerpo.append('familia_cargo', payload.familiaCargo);
    cuerpo.append('consentimiento', payload.consentimiento ? 'true' : 'false');
    const respuesta = await cliente.post<{ id?: string }>('/api/public/postulaciones', cuerpo);
    return { ok: true, id: respuesta?.id };
  }

  return { fetchSolicitudes, fetchPostulaciones, fetchMetricas, enviarPostulacion, fetchPerfil };
}
