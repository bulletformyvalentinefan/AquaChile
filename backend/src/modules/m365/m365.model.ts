// Modelo de la integración Microsoft 365 (Fase 1: lectura).
import { z } from 'zod';
import { HttpError } from '../../errores.js';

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
  deltaLink: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

const obligatorio = (campo: string, max: number) =>
  z
    .string({ error: `Falta ${campo}` })
    .trim()
    .min(1, { error: `Falta ${campo}` })
    .max(max, { error: `Máximo ${max} caracteres` });

const opcional = (max: number) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    z.string().trim().max(max, { error: `Máximo ${max} caracteres` }).optional(),
  );

export const guardarWorkspaceSchema = z.object({
  nombre: obligatorio('el nombre', 120),
  tenantDominio: obligatorio('el dominio del tenant', 200).regex(
    /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i,
    { error: 'Usa un dominio como aquachile.onmicrosoft.com' },
  ),
  siteId: obligatorio('el site_id', 500),
  driveId: obligatorio('el drive_id', 500),
  plannerGroupId: opcional(200),
  plannerPlanId: opcional(200),
  organizerId: opcional(320),
  senderEmail: opcional(320),
});
export type DatosWorkspaceM365 = z.infer<typeof guardarWorkspaceSchema>;

export interface TareaPlanner {
  id: string;
  titulo: string;
  bucketId: string;
  bucketNombre: string;
  porcentaje: number;
  inicio: string | null;
  vencimiento: string | null;
  creado: string;
}

export interface ItemDrive {
  id: string;
  nombre: string;
  esCarpeta: boolean;
  tamano: number | null;
  url: string | null;
  modificado: string | null;
}

export interface ReunionTeams {
  id: string;
  asunto: string;
  inicio: string;
  fin: string;
  urlReunion: string | null;
  urlWeb: string | null;
}

export interface Comprobacion {
  nombre: string;
  ok: boolean;
  detalle: string;
  requestId?: string;
}

export interface ResultadoConexion {
  ok: boolean;
  comprobaciones: Comprobacion[];
}

export interface CarpetaSharePoint {
  id: string;
  webUrl: string;
}

export interface ProcesoSharePoint {
  itemId: string;
  uuid: string;
  candidatoId: string;
  candidatoNombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  familia: string;
  fechaSolicitud: string | null;
  estado: string;
  etapaPlanner: string;
  fechaEntrevista: string | null;
  horaEntrevista: string | null;
  teamsMeetingId: string | null;
  joinWebUrl: string | null;
  transcriptStatus: string;
  responsableId: string | null;
  responsableNombre: string | null;
  observaciones: string;
  sharepointFolderId: string | null;
  sharepointFolderUrl: string | null;
  plannerTaskId: string | null;
  informeIaEstado: string;
  puntaje: number | null;
  categoria: string | null;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

export type NuevoProceso = Omit<ProcesoSharePoint, 'itemId' | 'creadoEn' | 'actualizadoEn'>;

export type OperacionOutbox =
  | 'crear_carpeta_sharepoint'
  | 'crear_tarea_planner'
  | 'enviar_correo'
  | 'procesar_transcripcion'
  | 'generar_informe';

export interface EntradaOutbox {
  id: string;
  aggregateType: string;
  aggregateId: string;
  operation: OperacionOutbox;
  payload: Record<string, unknown>;
  status: 'pendiente' | 'procesando' | 'ok' | 'error';
  attempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReunionCreada {
  id: string;
  joinUrl: string | null;
}

export interface TranscripcionTeams {
  id: string;
  creadaEn: string | null;
}

export interface PlantillaFamilia {
  familia: string;
  templateExcelItemId: string | null;
  templateWordItemId: string | null;
  cellMapping: Record<string, string>;
  preguntas: string[];
}

export interface ClienteM365 {
  probar(workspace: WorkspaceM365): Promise<ResultadoConexion>;
  listarTareas(workspace: WorkspaceM365): Promise<TareaPlanner[]>;
  listarItems(workspace: WorkspaceM365, ruta: string): Promise<ItemDrive[]>;
  listarReuniones(workspace: WorkspaceM365, desde: string, hasta: string): Promise<ReunionTeams[]>;
  crearCarpeta(workspace: WorkspaceM365, nombre: string): Promise<CarpetaSharePoint>;
  crearCarpetaEn(workspace: WorkspaceM365, parentId: string | null, nombre: string): Promise<CarpetaSharePoint>;
  asegurarRuta(workspace: WorkspaceM365, segmentos: string[]): Promise<CarpetaSharePoint>;
  moverCarpeta(workspace: WorkspaceM365, itemId: string, parentId: string, nombre: string): Promise<CarpetaSharePoint>;
  moverArchivo(workspace: WorkspaceM365, itemId: string, parentId: string, nombre: string): Promise<ItemDrive>;
  subirArchivo(workspace: WorkspaceM365, folderId: string, nombre: string, contenido: Uint8Array, mime: string): Promise<ItemDrive>;
  listarBuckets(workspace: WorkspaceM365): Promise<{ id: string; name: string; orderHint?: string }[]>;
  crearBucket(workspace: WorkspaceM365, nombre: string): Promise<{ id: string; name: string }>;
  crearTareaPlanner(workspace: WorkspaceM365, titulo: string, bucketId: string): Promise<{ id: string }>;
  moverTareaPlanner(workspace: WorkspaceM365, tareaId: string, bucketId: string): Promise<void>;
  enviarCorreo(workspace: WorkspaceM365, para: string, asunto: string, cuerpo: string): Promise<void>;
  crearReunion(
    workspace: WorkspaceM365,
    datos: { asunto: string; inicio: string; fin: string; invitados: string[]; organizador?: string },
  ): Promise<ReunionCreada>;
  listarTranscripciones(workspace: WorkspaceM365, meetingId: string): Promise<TranscripcionTeams[]>;
  descargarTranscripcion(workspace: WorkspaceM365, meetingId: string, transcriptId: string): Promise<string>;
  escribirRangoExcel(
    workspace: WorkspaceM365,
    itemId: string,
    hoja: string,
    rango: string,
    valores: unknown[][],
  ): Promise<void>;
  deltaDrive(workspace: WorkspaceM365, deltaLink?: string | null): Promise<{ items: ItemDrive[]; deltaLink: string | null }>;
  asegurarListaProcesos(workspace: WorkspaceM365): Promise<{ id: string; nombre: string }>;
  listarProcesos(workspace: WorkspaceM365): Promise<ProcesoSharePoint[]>;
  crearProceso(workspace: WorkspaceM365, datos: NuevoProceso): Promise<ProcesoSharePoint>;
  actualizarProceso(workspace: WorkspaceM365, itemId: string, datos: Partial<NuevoProceso>): Promise<void>;
}

// Evita que una ruta del usuario salga del drive configurado.
export function normalizarRuta(ruta: string): string {
  const limpia = ruta.trim().replace(/^\/+|\/+$/g, '');
  const segmentos = limpia.split('/').filter(Boolean);
  if (segmentos.some((segmento) => segmento === '.' || segmento === '..')) {
    throw new HttpError(400, 'La ruta de SharePoint no es válida');
  }
  return segmentos.join('/');
}

const DIA_MS = 86_400_000;

// Rango por defecto: última semana y próxima semana. Máximo 31 días.
export function rangoReuniones(desde?: string, hasta?: string): { desde: string; hasta: string } {
  const ahora = Date.now();
  const fin = hasta ? new Date(`${hasta}T23:59:59.999Z`) : new Date(ahora + 7 * DIA_MS);
  const inicio = desde ? new Date(`${desde}T00:00:00.000Z`) : new Date(ahora - 7 * DIA_MS);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
    throw new HttpError(400, 'Las fechas de reuniones no son válidas');
  }
  if (fin < inicio) throw new HttpError(400, 'La fecha final debe ser posterior a la inicial');
  if (fin.getTime() - inicio.getTime() > 31 * DIA_MS) {
    throw new HttpError(400, 'El rango máximo para reuniones es de 31 días');
  }
  return { desde: inicio.toISOString(), hasta: fin.toISOString() };
}
