// Tipos centrales — espejo de ERS §6 y del contrato de la API Go
// (docs/REQUERIMIENTOS_MVP.md §5). Sin PII real: los fixtures son ficticios.

export type Rol = 'analista' | 'evaluador' | 'jefatura' | 'admin';
export type Origen = 'EXTERNO' | 'INTERNO';
export type EstadoPostulacion = 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'EXPIRADA';
export type EstadoFlujo =
  | 'Evaluación Recibida'
  | 'Entrevista Agendada'
  | 'Entrevista Realizada'
  | 'Informe enviado';
export type Categoria = 'Recomendado' | 'Recomendado con observaciones' | 'No recomendado' | '';
export type Ajuste = 'ALTO' | 'MEDIO' | 'BAJO' | '';

/** Permisos efectivos que devuelve GET /api/me (domain.Permiso en Go). */
export type Permiso =
  | 'solicitud:crear'
  | 'solicitud:ver_propias'
  | 'solicitud:ver_todas'
  | 'solicitud:asignar'
  | 'solicitud:transicionar'
  | 'postulacion:aceptar'
  | 'postulacion:rechazar'
  | 'evaluacion:guardar'
  | 'evaluacion:aprobar'
  | 'auditoria:ver'
  | 'metricas:ver'
  | 'usuarios:gestionar';

/** Perfil interno de la sesión. El rol lo resuelve el servidor, nunca el navegador. */
export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  permisos: Permiso[];
}

export interface PostulacionPublica {
  id: string; // UUID de negocio; nunca number
  nombreCompleto: string;
  correoHash: string;
  cargoInteres: string;
  familiaCargo: string;
  cvRef: string | null;
  estado: EstadoPostulacion;
  motivoRechazo: string;
  ipHash: string;
  createdAt: string; // ISO UTC
  expiresAt: string; // ISO UTC
  decidedBy: string;
  decidedAt: string;
  slaVencido?: boolean;
}

export interface Solicitud {
  id: string; // UUID de negocio; nunca number
  version: number; // control de concurrencia optimista (PATCH)
  nombre: string;
  reclutador: string;
  analistaId: string;
  analista: string; // nombre para mostrar
  evaluadorId: string;
  evaluador: string;
  origen: Origen;
  familia: string;
  cargo: string;
  ubicacion: string;
  requiereRef: 'SÍ' | 'NO';
  ceco: string;
  cv: string; // id del documento CV ('' si no hay)
  aspectos: string;
  referido: 'SÍ' | 'NO' | '';
  mes: string; // AAAA-MM de la fecha de solicitud
  fechaSol: string; // AAAA-MM-DD
  fechaEntrev: string; // ISO o ''
  fechaEnvio: string; // AAAA-MM-DD o ''
  categoria: Categoria;
  ajuste: Ajuste;
  estado: EstadoFlujo;
}

export interface PuntajeCompetencia {
  competencia: string;
  puntaje: number;
}

/** Informe de selección (borrador o aprobado). */
export interface Evaluacion {
  notas: string;
  competencias: PuntajeCompetencia[];
  evidencia: string;
  sintesis: string;
  fortalezas: string;
  brechas: string;
  ajuste: Ajuste;
  categoria: Categoria;
  estado: 'borrador' | 'aprobada';
  updatedAt: string;
}

export interface Documento {
  id: string;
  tipo: 'cv' | 'descriptor' | 'informe' | 'entrevista';
  nombre: string;
  mime: string;
  bytes: number;
  createdAt: string;
}

export interface Notificacion {
  id: string;
  tipo: string;
  texto: string;
  solicitudId: string | null;
  leida: boolean;
  createdAt: string;
}

export interface EventoAuditoria {
  id: number;
  actor: string;
  entidad: string;
  accion: string;
  solicitudId: string | null;
  fromEstado: string;
  toEstado: string;
  createdAt: string;
}

export interface Catalogos {
  familias: string[];
  reclutadores: string[];
  ubicaciones: string[];
  competencias: string[];
  motivos: string[];
  evaluadores: { id: string; nombre: string }[];
}

/** Agregados del dashboard tal como los calcula GET /api/metricas. */
export interface Metricas {
  total: number;
  por_categoria: { categoria: string; cantidad: number }[];
  por_familia_origen: { familia: string; origen: string; cantidad: number }[];
  por_reclutador: { reclutador: string; cantidad: number }[];
  por_mes: { mes: string; cantidad: number }[];
  timing_promedio_dias: number | null;
}

export interface FiltroSolicitudes {
  q: string;
  familia: string;
  estado: string;
  reclutador: string;
  categoria: string;
  page: number; // base 1
  perPage: number;
}

export interface Pagina<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

/** Campos del formulario de solicitud (RF-SOL-01) con sus archivos. */
export interface NuevaSolicitud {
  reclutador: string;
  nombre: string;
  origen: Origen | '';
  familia: string;
  cargo: string;
  ubicacion: string;
  requiereRef: 'SÍ' | 'NO' | '';
  ceco: string;
  aspectos: string;
  referido: 'SÍ' | 'NO' | '';
  cv: File | null;
  descriptor: File | null;
}

/** Campos editables desde la bandeja (PATCH). */
export interface CambiosSolicitud {
  reclutador?: string;
  familia?: string;
  cargo?: string;
  ubicacion?: string;
  ceco?: string;
  aspectos?: string;
  fechaEntrevista?: string; // ISO; '' limpia
  evaluadorId?: string;
}

export interface EnvioPostulacion {
  nombreCompleto: string;
  correo: string;
  cargoInteres: string;
  familiaCargo: string;
  consentimiento: boolean;
  cv: File;
  idempotencyKey: string;
}
