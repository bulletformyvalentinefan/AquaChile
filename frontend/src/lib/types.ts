import type {
  ESTADOS_EVALUACION,
  ESTADOS_SOLICITUD,
  ETAPAS_PLANNER,
  FAMILIAS_CARGO,
  RESULTADOS_EVALUACION,
  ROLES,
} from './catalogos';

export type FamiliaCargo = (typeof FAMILIAS_CARGO)[number];
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];
export type EtapaPlanner = (typeof ETAPAS_PLANNER)[number];
export type ResultadoEvaluacion = (typeof RESULTADOS_EVALUACION)[number];
export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number];
export type Rol = (typeof ROLES)[number];

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
}

export interface Candidato {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo;
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevoCandidato {
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo | '';
}

export interface Solicitud {
  id: string;
  candidatoId: string;
  candidatoNombre: string;
  cargo: string;
  familia: FamiliaCargo;
  fechaSolicitud: string; // YYYY-MM-DD
  estado: EstadoSolicitud;
  etapaPlanner: EtapaPlanner;
  fechaEntrevista: string | null; // YYYY-MM-DD
  horaEntrevista: string | null; // HH:mm
  teamsMeetingId: string | null;
  joinWebUrl: string | null;
  calendarioTipo: 'teams' | 'google' | 'local' | null;
  calendarEventUrl: string | null;
  googleEventId: string | null;
  transcriptStatus: string;
  categoria: ResultadoEvaluacion | null;
  responsableId: string | null;
  responsableNombre: string | null;
  observaciones: string;
  sharepointFolderId: string | null;
  sharepointFolderUrl: string | null;
  syncEstado: string;
  lastSyncAt: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevaSolicitud {
  candidatoId: string;
  cargo: string;
  familia: FamiliaCargo | '';
  fechaSolicitud: string;
  responsableId: string;
  observaciones: string;
}

export interface FiltrosSolicitud {
  limit?: number;
  offset?: number;
  q?: string;
  estado?: EstadoSolicitud | '';
  familia?: FamiliaCargo | '';
  responsableId?: string;
  desde?: string;
  hasta?: string;
}

export type EstadoPostulacion = 'Pendiente' | 'Aceptada' | 'Rechazada';

export interface Postulacion {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo;
  mensaje: string;
  cvUrl: string | null;
  estado: EstadoPostulacion;
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevaPostulacion {
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo | '';
  mensaje: string;
  cvUrl: string;
  consentimiento: boolean;
}

export interface RespuestaPostulacion {
  codigo: string;
}

export interface Evaluacion {
  id: string;
  solicitudId: string;
  fechaEvaluacion: string; // YYYY-MM-DD
  resultado: ResultadoEvaluacion;
  observaciones: string;
  estado: EstadoEvaluacion;
  creadoEn: string;
  actualizadoEn: string;
}

export interface FormularioEvaluacion {
  fechaEvaluacion: string;
  resultado: ResultadoEvaluacion | '';
  observaciones: string;
  estado: EstadoEvaluacion;
}

export const TIPOS_DOCUMENTO = ['cv', 'entrevista', 'informe'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export interface Documento {
  id: string;
  solicitudId: string;
  tipo: TipoDocumento;
  nombreOriginal: string;
  mime: string;
  bytes: number;
  url: string | null;
  proveedor: 'base' | 'sharepoint';
  itemId: string | null;
  creadoEn: string;
}

export interface IndicadoresDashboard {
  totalCandidatos: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
}

export interface Conteo {
  etiqueta: string;
  total: number;
}

export interface PuntoMes {
  mes: string; // YYYY-MM
  creadas: number;
  finalizadas: number;
}

export interface CargaResponsable {
  nombre: string;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  total: number;
}

export interface CargoEstadistica {
  cargo: string;
  total: number;
  recomendados: number;
  diasPromedio: number;
}

export interface EstadisticasResumen {
  totalSolicitudes: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  totalCandidatos: number;
  totalDocumentos: number;
  evaluacionesCompletadas: number;
  evaluacionesRecomendadas: number;
  diasPromedioCierre: number;
  postulacionesPendientes: number;
  postulacionesAceptadas: number;
  postulacionesRechazadas: number;
}

export interface Estadisticas {
  resumen: EstadisticasResumen;
  porMes: PuntoMes[];
  embudo: Conteo[];
  porFamilia: Conteo[];
  porResponsable: CargaResponsable[];
  resultados: Conteo[];
  postulaciones: Conteo[];
  cargos: CargoEstadistica[];
  documentos: Conteo[];
}

export interface WorkspaceM365 {
  id: number;
  nombre: string;
  tenantDominio: string;
  siteId: string;
  driveId: string;
  plannerGroupId: string | null;
  plannerPlanId: string | null;
  organizerId: string | null;
  senderEmail: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface EstadoM365 {
  credencialesConfiguradas: boolean;
  workspace: WorkspaceM365 | null;
}

export interface DatosWorkspaceM365 {
  nombre: string;
  tenantDominio: string;
  siteId: string;
  driveId: string;
  plannerGroupId: string;
  plannerPlanId: string;
  organizerId: string;
  senderEmail: string;
}

export interface TareaM365 {
  id: string;
  titulo: string;
  bucketId: string;
  bucketNombre: string;
  porcentaje: number;
  inicio: string | null;
  vencimiento: string | null;
  creado: string;
  url: string;
}

export interface ItemM365 {
  id: string;
  nombre: string;
  esCarpeta: boolean;
  tamano: number | null;
  url: string | null;
  modificado: string | null;
}

export interface ReunionM365 {
  id: string;
  asunto: string;
  inicio: string;
  fin: string;
  urlReunion: string | null;
  urlWeb: string | null;
}

export interface ComprobacionM365 {
  nombre: string;
  ok: boolean;
  detalle: string;
  requestId?: string;
}

export interface ResultadoConexionM365 {
  ok: boolean;
  comprobaciones: ComprobacionM365[];
}
