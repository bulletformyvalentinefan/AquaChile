// Worker M365: procesa el outbox fuera del request HTTP. Reintenta con backoff
// y actualiza los campos de espejo de la solicitud al terminar cada operación.
import type { ClienteM365, EntradaOutbox, WorkspaceM365 } from './m365.model.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';

export interface DepsWorker {
  cliente: ClienteM365;
  outbox: RepoOutbox;
  workspace: RepoM365;
  guardarResultado: (aggregateId: string, cambios: Record<string, string>) => Promise<void>;
  limite?: number;
}

export async function procesarLote(deps: DepsWorker): Promise<number> {
  const workspace = await deps.workspace.obtener();
  if (!workspace) return 0;

  const pendientes = await deps.outbox.reclamar(deps.limite ?? 10);
  for (const entrada of pendientes) {
    try {
      await procesarEntrada(deps.cliente, workspace, deps.guardarResultado, entrada);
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
  entrada: EntradaOutbox,
): Promise<void> {
  if (entrada.operation === 'crear_carpeta_sharepoint') {
    const nombre = String(entrada.payload.nombre ?? '').trim();
    if (!nombre) throw new Error('Falta el nombre de la carpeta en la operación');
    const carpeta = await cliente.crearCarpeta(workspace, nombre);
    await guardar(entrada.aggregateId, {
      sharepoint_folder_id: carpeta.id,
      sharepoint_folder_url: carpeta.webUrl,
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
