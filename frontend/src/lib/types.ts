import type {
  ESTADOS_EVALUACION,
  ESTADOS_SOLICITUD,
  ETAPAS_PLANNER,
  FAMILIAS_CARGO,
  RESULTADOS_EVALUACION,
  RESULTADOS_PROCESO,
  ROLES,
} from './catalogos';

export type FamiliaCargo = (typeof FAMILIAS_CARGO)[number];
export type EstadoSolicitud = (typeof ESTADOS_SOLICITUD)[number];
export type EtapaPlanner = (typeof ETAPAS_PLANNER)[number];
export type ConfirmacionEntrevista = 'pendiente' | 'confirmada' | 'rechazada' | 'reagendar';
export type ResultadoEvaluacion = (typeof RESULTADOS_EVALUACION)[number];
export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number];
export type ResultadoProceso = (typeof RESULTADOS_PROCESO)[number];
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
  tags: string[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface NuevoCandidato {
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: FamiliaCargo | '';
  tags: string[];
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
  confirmacion: ConfirmacionEntrevista;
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
  sharepointFolderPath: string | null;
  plannerTaskId: string | null;
  informeIaEstado: string;
  resultadoProceso: ResultadoProceso | null;
  motivoCierre: string | null;
  cerradaEn: string | null;
  cerradaPor: string | null;
  etapaDesde: string;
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
  etapa?: EtapaPlanner | '';
  familia?: FamiliaCargo | '';
  responsableId?: string;
  sinResponsable?: 'true' | 'false' | '';
  estancadas?: 'true' | 'false' | '';
  entrevista?: 'hoy' | 'proximos7' | '';
  confirmacion?: ConfirmacionEntrevista | '';
  evaluacionPendiente?: 'true' | '';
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
  requisicionId: string | null;
  requisicionTitulo: string | null;
  fuente: string;
  campana: string;
  respuestasFiltro: Record<string, boolean>;
  filtroEstado: 'pendiente' | 'cumple' | 'no_cumple';
  consentimientoVersion: string;
  motivoRechazo: string | null;
  mensaje: string;
  cvUrl: string | null;
  cvNombre: string | null;
  coincidencias?: string[];
  extracto?: string;
  sinTexto?: boolean;
  responsableNombre?: string | null;
  solicitudId?: string | null;
  enlaceCandidato?: string | null;
  posibleDuplicado?: boolean;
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
  requisicionId?: string;
  fuente?: string;
  campana?: string;
  respuestasFiltro?: Record<string, boolean>;
  mensaje: string;
  cvArchivo: File | null;
  consentimiento: boolean;
}

export interface RespuestaPostulacion {
  codigo: string;
}

export const ESTADOS_REQUISICION = ['borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada'] as const;
export type EstadoRequisicion = (typeof ESTADOS_REQUISICION)[number];

export interface Planta {
  id: string;
  nombre: string;
}

export interface FamiliaCargoRegistro {
  id: string;
  nombre: string;
}

export interface CargoRegistro {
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
  filtros: FiltroRequisicion[];
  motivoRechazo: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface CatalogosS1 {
  plantas: Planta[];
  familias: FamiliaCargoRegistro[];
  cargos: CargoRegistro[];
}

export interface NuevaRequisicion {
  titulo: string;
  plantaId?: string | null;
  cargo: string;
  familia: string;
  headcount: number;
  prioridad: 'baja' | 'normal' | 'alta';
  fechaRequerida?: string | null;
  descripcion: string;
  analistaId?: string | null;
  filtros: FiltroRequisicion[];
}

export interface Mensaje {
  id: string;
  candidatoId: string | null;
  solicitudId: string | null;
  postulacionId: string | null;
  destinatario: string;
  plantilla: string;
  asunto: string;
  cuerpo: string;
  estado: 'pendiente' | 'procesando' | 'enviado' | 'error';
  intentos: number;
  proximoIntento: string;
  ultimoError: string | null;
  metadata: Record<string, unknown>;
  creadoEn: string;
  enviadoEn: string | null;
}

export interface PlantillaMensajeVista {
  clave: string;
  nombre: string;
  variables: string[];
  ejemplo: string;
  asunto: string;
  cuerpo: string;
  actualizadoEn: string;
  actualizadoPor: string | null;
  personalizada: boolean;
}

export interface EventoAuditoria {
  id: string;
  actorId: string | null;
  actorNombre: string | null;
  actorRol: string | null;
  entidad: string;
  entidadId: string | null;
  accion: string;
  datos: Record<string, unknown>;
  creadoEn: string;
}

export interface Expediente {
  candidato: Candidato;
  postulaciones: Postulacion[];
  solicitudes: Solicitud[];
  evaluaciones: Evaluacion[];
  documentos: {
    id: string;
    solicitudId: string;
    tipo: string;
    nombreOriginal: string;
    mime: string;
    bytes: number;
    url: string | null;
    proveedor: string;
    itemId: string | null;
    creadoEn: string;
  }[];
  mensajes: Mensaje[];
  timeline: EventoAuditoria[];
  proximaAccion: string;
}

export interface MiPostulacion {
  postulacion: {
    id: string;
    nombre: string;
    cargo: string;
    familia: string;
    estado: EstadoPostulacion;
    motivoRechazo: string | null;
    requisicionTitulo: string | null;
    creadoEn: string;
  };
  derechos: { id: string; tipo: string; detalle: string; estado: string; creadoEn: string }[];
}

export interface CompetenciaEvaluacion {
  competencia: string;
  nota: number;
  evidencia: string;
}

export interface Evaluacion {
  id: string;
  solicitudId: string;
  fechaEvaluacion: string; // YYYY-MM-DD
  resultado: ResultadoEvaluacion;
  observaciones: string;
  competencias: CompetenciaEvaluacion[];
  estado: EstadoEvaluacion;
  creadoEn: string;
  actualizadoEn: string;
}

export interface FormularioEvaluacion {
  fechaEvaluacion: string;
  resultado: ResultadoEvaluacion | '';
  observaciones: string;
  competencias: CompetenciaEvaluacion[];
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

export interface CargoNovedad {
  cargo: string;
  total: number;
}

export interface EntrevistaAgenda {
  id: string;
  candidatoNombre: string;
  cargo: string;
  fecha: string;
  hora: string;
  confirmacion: ConfirmacionEntrevista;
}

export interface IndicadoresOperacion {
  nuevasPostulaciones: number;
  sinResponsable: number;
  entrevistasHoy: number;
  estancadas: number;
  confirmacionesPendientes: number;
  cargosNuevos: CargoNovedad[];
  contratados: number;
  rechazados: number;
  desistidos: number;
  sinResultado: number;
  tiempoPromedioCierreDias: number;
  tiempoPromedioContratacionDias: number;
  tiempoPromedioEtapaDias: number;
  postulacionesNoCumplenFiltro: number;
}

export interface IndicadoresEvaluador {
  evaluacionesPendientes: number;
  entrevistasHoy: number;
  confirmacionesPendientes: number;
  estancadas: number;
  agenda: EntrevistaAgenda[];
}

export interface IndicadoresJefatura {
  requisicionesEnRevision: number;
  publicadas: number;
  postulacionesNuevas: number;
  cargosNuevos: CargoNovedad[];
}

export interface RequisicionResumen {
  id: string;
  codigo: string;
  titulo: string;
  cargo: string;
  estado: EstadoRequisicion;
  creadoEn: string;
  postulacionesNuevas?: number;
}

export type PanelDashboard =
  | { alcance: 'global'; indicadores: IndicadoresOperacion }
  | { alcance: 'asignado'; indicadores: IndicadoresEvaluador }
  | {
      alcance: 'jefatura';
      indicadores: IndicadoresJefatura;
      requisiciones: {
        total: number;
        enRevision: number;
        publicadas: number;
        cerradas: number;
        items: RequisicionResumen[];
      };
    };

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

export interface ArchivoM365 extends ItemM365 {
  solicitud: {
    id: string;
    candidatoNombre: string;
    cargo: string;
    familia: string;
    estado: EstadoSolicitud;
    etapaPlanner: EtapaPlanner;
    informeIaEstado: string;
  } | null;
}

export interface TareaTableroM365 {
  id: string;
  titulo: string;
  bucketId: string;
  bucketNombre: string;
  porcentaje: number;
  inicio: string | null;
  vencimiento: string | null;
  creado: string;
  url: string;
  solicitudId: string;
  candidatoNombre: string;
  cargo: string;
  familia: string;
  estado: EstadoSolicitud;
  etapaPlanner: EtapaPlanner;
  sharepointFolderUrl: string | null;
  fechaEntrevista: string | null;
  horaEntrevista: string | null;
  joinWebUrl: string | null;
  transcriptStatus: string;
  informeIaEstado: string;
  responsableId: string | null;
  responsableNombre: string | null;
}

export interface TableroM365 {
  buckets: { id: string; nombre: string }[];
  tareas: TareaTableroM365[];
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
