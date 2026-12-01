// Worker M365: procesa el outbox fuera del request HTTP. Reintenta con backoff
// y actualiza los campos de espejo de la solicitud al terminar cada operación.
import type { CvPublico } from '../documentos/documentos.model.js';
import type { ClienteM365, EntradaOutbox, WorkspaceM365 } from './m365.model.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';

export interface DepsWorker {
  cliente: ClienteM365;
  outbox: RepoOutbox;
  workspace: RepoM365;
  guardarResultado: (aggregateId: string, cambios: Record<string, string>) => Promise<void>;
  moverCv?: (solicitudId: string, cv: CvPublico) => Promise<void>;
  agendarEntrevista?: (solicitudId: string, fecha: string, hora: string, organizador?: string) => Promise<void>;
  procesarTranscripcion?: (onlineMeetingId: string, transcriptId: string) => Promise<void>;
  generarDocumentosFamilia?: (solicitudId: string) => Promise<unknown>;
  limite?: number;
}

export async function procesarLote(deps: DepsWorker): Promise<number> {
  const workspace = await deps.workspace.obtener();
  if (!workspace) return 0;

  const pendientes = await deps.outbox.reclamar(deps.limite ?? 10);
  for (const entrada of pendientes) {
    try {
      await procesarEntrada(
        deps.cliente,
        workspace,
        deps.guardarResultado,
        deps.moverCv,
        deps.agendarEntrevista,
        deps.procesarTranscripcion,
        deps.generarDocumentosFamilia,
        entrada,
      );
      await deps.outbox.marcarOk(entrada.id);
    } catch (error) {
      await deps.outbox.marcarError(entrada.id, error instanceof Error ? error.message : 'Error desconocido');
    }
  }
  return pendientes.length;
}

async function procesarEntrada(
  cliente: ClienteM365,
  workspace: WorkspaceM365,
  guardar: (aggregateId: string, cambios: Record<string, string>) => Promise<void>,
  moverCv: DepsWorker['moverCv'],
  agendarEntrevista: DepsWorker['agendarEntrevista'],
  procesarTranscripcion: DepsWorker['procesarTranscripcion'],
  generarDocumentosFamilia: DepsWorker['generarDocumentosFamilia'],
  entrada: EntradaOutbox,
): Promise<void> {
  if (entrada.operation === 'crear_carpeta_sharepoint') {
    const ruta = Array.isArray(entrada.payload.ruta)
      ? (entrada.payload.ruta as string[]).map((x) => String(x).trim()).filter(Boolean)
      : [];
    const nombre = String(entrada.payload.nombre ?? '').trim();
    if (ruta.length === 0 && !nombre) throw new Error('Falta la ruta de la carpeta en la operación');
    const carpeta = ruta.length > 0
      ? await cliente.asegurarRuta(workspace, ruta)
      : await cliente.crearCarpeta(workspace, nombre);
    await guardar(entrada.aggregateId, {
      sharepoint_folder_id: carpeta.id,
      sharepoint_folder_url: carpeta.webUrl,
      sharepoint_folder_path: ruta.join('/'),
      sync_estado: 'SINCRONIZADO',
      last_sync_at: new Date().toISOString(),
    });
    return;
  }

  if (entrada.operation === 'crear_tarea_planner') {
    const titulo = String(entrada.payload.titulo ?? '').trim();
    const etapa = String(entrada.payload.etapa ?? '').trim();
    if (!titulo) throw new Error('Falta el título de la tarea en la operación');

    const buckets = await cliente.listarBuckets(workspace);
    let bucket = buckets.find((b) => b.name === etapa);
    if (!bucket) bucket = await cliente.crearBucket(workspace, etapa);

    const tarea = await cliente.crearTareaPlanner(workspace, titulo, bucket.id);
    await guardar(entrada.aggregateId, {
      planner_task_id: tarea.id,
      sync_estado: 'PLANNER_OK',
      last_sync_at: new Date().toISOString(),
    });
    return;
  }

  if (entrada.operation === 'mover_cv') {
    const cv = entrada.payload.cv as CvPublico | undefined;
    if (!cv?.itemId) return;
    if (!moverCv) throw new Error('Falta el manejador para mover el CV');
    await moverCv(entrada.aggregateId, cv);
    return;
  }

  if (entrada.operation === 'agendar_entrevista') {
    const fecha = String(entrada.payload.fecha ?? '');
    const hora = String(entrada.payload.hora ?? '');
    const organizador = entrada.payload.organizador ? String(entrada.payload.organizador) : undefined;
    if (!fecha || !hora) throw new Error('Falta la fecha u hora de la entrevista');
    if (!agendarEntrevista) throw new Error('Falta el manejador para agendar la entrevista');
    await agendarEntrevista(entrada.aggregateId, fecha, hora, organizador);
    return;
  }

  if (entrada.operation === 'procesar_transcripcion') {
    const onlineMeetingId = String(entrada.payload.onlineMeetingId ?? '');
    const transcriptId = String(entrada.payload.transcriptId ?? '');
    if (!onlineMeetingId || !transcriptId) throw new Error('Falta la reunión o la transcripción');
    if (!procesarTranscripcion) throw new Error('Falta el manejador de transcripciones');
    await procesarTranscripcion(onlineMeetingId, transcriptId);
    return;
  }

  if (entrada.operation === 'generar_informe') {
    if (!generarDocumentosFamilia) throw new Error('Falta el manejador para generar los documentos de la familia');
    await generarDocumentosFamilia(entrada.aggregateId);
    return;
  }

  if (entrada.operation === 'enviar_correo') {
    const para = String(entrada.payload.para ?? '');
    const asunto = String(entrada.payload.asunto ?? '');
    const cuerpo = String(entrada.payload.cuerpo ?? '');
    if (!para) throw new Error('Falta el destinatario en la operación');
    await cliente.enviarCorreo(workspace, para, asunto, cuerpo);
    return;
  }

  throw new Error(`Operación no soportada: ${entrada.operation}`);
}

const ETAPAS = ['Evaluación Recibida', 'Entrevista Agendada', 'Entrevista Realizada', 'Informe enviado'];

export interface DepsSync {
  cliente: ClienteM365;
  workspace: RepoM365;
  listarSolicitudesPlanner: () => Promise<Array<{ id: string; plannerTaskId: string; etapa: string; estado: string }>>;
  guardarEtapa: (id: string, etapa: string, estado: string) => Promise<void>;
}

// Lee las tareas reales de Planner y refleja en la app los cambios de bucket.
export async function sincronizarPlanner(deps: DepsSync): Promise<number> {
  const workspace = await deps.workspace.obtener();
  if (!workspace?.plannerPlanId) return 0;

  const [tareas, buckets, solicitudes] = await Promise.all([
    deps.cliente.listarTareas(workspace),
    deps.cliente.listarBuckets(workspace),
    deps.listarSolicitudesPlanner(),
  ]);
  const nombres = new Map(buckets.map((b) => [b.id, b.name]));
  let cambios = 0;

  for (const solicitud of solicitudes) {
    // Planner no puede reabrir un proceso cerrado desde la ficha.
    if (solicitud.estado === 'Finalizada') continue;
    const tarea = tareas.find((t) => t.id === solicitud.plannerTaskId);
    if (!tarea) continue;
    const etapa = nombres.get(tarea.bucketId);
    if (!etapa || !ETAPAS.includes(etapa) || etapa === solicitud.etapa) continue;
    const estado = etapa === 'Informe enviado' ? 'Finalizada' : etapa === 'Evaluación Recibida' ? 'Pendiente' : 'En proceso';
    await deps.guardarEtapa(solicitud.id, etapa, estado);
    cambios += 1;
  }
  return cambios;
}

// Consulta el delta de SharePoint y guarda el nuevo deltaLink para la próxima vuelta.
export async function sincronizarDelta(deps: { cliente: ClienteM365; workspace: RepoM365 }): Promise<number> {
  const workspace = await deps.workspace.obtener();
  if (!workspace) return 0;
  const { items, deltaLink } = await deps.cliente.deltaDrive(workspace, workspace.deltaLink);
  if (deltaLink) await deps.workspace.actualizarDeltaLink(deltaLink);
  return items.length;
}
