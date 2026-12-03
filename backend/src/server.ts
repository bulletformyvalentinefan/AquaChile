import { crearApp } from './app.js';
import { config } from './config.js';
import { cerrarPool, consultar, verificarBase } from './db.js';
import { crearRepoAcciones } from './modules/asistente/asistente.acciones.repository.js';
import { crearRepoConversaciones } from './modules/asistente/conversaciones.repository.js';
import { crearClienteAsistente } from './modules/asistente/asistente.cliente.js';
import { crearRepoCandidatos } from './modules/candidatos/candidatos.repository.js';
import { crearRepoDashboard } from './modules/dashboard/dashboard.repository.js';
import { crearRepoDocumentos } from './modules/documentos/documentos.repository.js';
import { crearRepoEstadisticas } from './modules/estadisticas/estadisticas.repository.js';
import { crearRepoEvaluaciones } from './modules/evaluaciones/evaluaciones.repository.js';
import { crearClienteGraph } from './modules/m365/graph.client.js';
import { crearRepoM365 } from './modules/m365/m365.repository.js';
import { crearServicioM365 } from './modules/m365/m365.service.js';
import { crearRepoOutbox } from './modules/m365/outbox.repository.js';
import { crearRepoSuscripcionesGraph } from './modules/m365/suscripciones.repository.js';
import { crearServicioSuscripcionesGraph } from './modules/m365/suscripciones.service.js';
import { procesarLote, sincronizarDelta, sincronizarPlanner } from './modules/m365/m365.worker.js';
import { crearProveedorCorreo } from './modules/notificaciones/notificaciones.proveedor.js';
import { crearRepoMensajes } from './modules/notificaciones/notificaciones.repository.js';
import { crearRepoPlantillas } from './modules/notificaciones/plantillas.repository.js';
import { crearServicioNotificaciones } from './modules/notificaciones/notificaciones.service.js';
import { crearRepoS1 } from './modules/s1/s1.repository.js';
import { crearRepoAuditoria } from './modules/auditoria/auditoria.repository.js';
import { crearServicioAuditoria } from './modules/auditoria/auditoria.service.js';
import { crearRepoExpediente } from './modules/expediente/expediente.repository.js';
import { crearRepoPortal } from './modules/portal/portal.repository.js';
import { crearRepoPostulaciones } from './modules/postulaciones/postulaciones.repository.js';
import { crearRepoSolicitudes } from './modules/solicitudes/solicitudes.repository.js';
import { crearRepoUsuarios } from './modules/usuarios/usuarios.repository.js';
import { crearRepoAvisos } from './modules/avisos/avisos.repository.js';
import { crearServicioAvisos } from './modules/avisos/avisos.service.js';

const repoM365 = crearRepoM365(consultar);
const outbox = crearRepoOutbox(consultar);
const mensajes = crearRepoMensajes(consultar);
const plantillas = crearRepoPlantillas(consultar);
const s1 = crearRepoS1(consultar);
const auditoria = crearRepoAuditoria(consultar);
const servicioAuditoria = crearServicioAuditoria(auditoria);
const expediente = crearRepoExpediente(consultar);
const portal = crearRepoPortal(consultar);
const solicitudes = crearRepoSolicitudes(consultar);
const avisos = crearRepoAvisos(consultar);
const notificaciones = crearServicioNotificaciones({
  repo: mensajes,
  proveedor: crearProveedorCorreo({
    apiKey: config.mailApiKey,
    dominio: config.mailDominio,
    replyTo: config.mailReplyTo,
    timeoutMs: config.mailTimeoutMs,
    enviarReal: config.mailEnviarReal,
  }),
  maxDiario: config.mailMaxDiario,
  solicitudes,
  plantillas,
  bloquearDominiosDePrueba: config.esProduccion,
});
const clienteM365 = crearClienteGraph({
  tenantId: config.azureTenantId,
  clientId: config.azureClientId,
  clientSecret: config.azureClientSecret,
});
const candidatos = crearRepoCandidatos(consultar);
const usuarios = crearRepoUsuarios(consultar);
const servicioAvisos = crearServicioAvisos({
  repo: avisos,
  usuarios,
  notificaciones,
  appUrl: config.appUrl,
});
const evaluaciones = crearRepoEvaluaciones(consultar);
const documentos = crearRepoDocumentos(consultar);
const clienteAsistente = crearClienteAsistente({
  url: config.asistenteUrl,
  token: config.asistenteToken,
  timeoutMs: config.asistenteTimeoutMs,
  nodeEnv: config.nodeEnv,
});
const servicioM365 = crearServicioM365({
  repo: repoM365,
  outbox,
  solicitudes,
  candidatos,
  documentos,
  evaluaciones,
  cliente: clienteM365,
  asistente: clienteAsistente,
  notificaciones,
  avisos: servicioAvisos,
  auditoria: servicioAuditoria,
  usuarios,
  preguntasCargo: (cargo, familia) => s1.preguntasAprobadas(cargo, familia),
  credencialesConfiguradas: Boolean(config.azureTenantId && config.azureClientId && config.azureClientSecret),
  organizadorCorreo: config.mailOrganizador,
});
const suscripciones = crearServicioSuscripcionesGraph({
  repo: crearRepoSuscripcionesGraph(consultar),
  cliente: clienteM365,
  outbox,
  notificationUrl: config.graphWebhookUrl,
  clientState: config.graphWebhookClientState,
});

const app = crearApp(
  {
    solicitudes,
    candidatos,
    usuarios,
    evaluaciones,
    dashboard: crearRepoDashboard(consultar),
    estadisticas: crearRepoEstadisticas(consultar),
    postulaciones: crearRepoPostulaciones(consultar),
    documentos,
    conversaciones: crearRepoConversaciones(consultar),
    acciones: crearRepoAcciones(consultar),
    m365: repoM365,
    outbox,
    mensajes,
    plantillas,
    avisos,
    s1,
    auditoria,
    expediente,
    portal,
  },
  { verificarBase, clienteM365, notificaciones, m365: servicioM365, suscripciones },
);

// Actualiza solo los campos de espejo de una solicitud, con columnas fijas.
async function guardarResultado(aggregateId: string, cambios: Record<string, string>) {
  const columnas = ['sharepoint_folder_id', 'sharepoint_folder_url', 'sharepoint_folder_path', 'planner_task_id', 'planner_etag', 'sync_estado', 'last_sync_at'];
  const sets: string[] = [];
  const valores: unknown[] = [aggregateId];
  for (const columna of columnas) {
    if (cambios[columna] !== undefined) {
      sets.push(`${columna} = $${valores.length + 1}`);
      valores.push(cambios[columna]);
    }
  }
  if (sets.length === 0) return;
  await consultar(`update public.solicitudes set ${sets.join(', ')} where id = $1`, valores);
}

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`API escuchando en 0.0.0.0:${config.port} (${config.nodeEnv})`);
  if (!config.databaseUrl) {
    console.warn('⚠ Falta DATABASE_URL: las consultas a la base fallarán.');
  }
});

// Suscripción Graph a transcripciones: se crea al arrancar y se renueva cada 30 min.
function renovarSuscripcionGraph() {
  void suscripciones.asegurar()
    .catch((error) => console.error('Suscripción Graph:', error instanceof Error ? error.message : error));
}
// Espera a que el ingress y el webhook estén disponibles antes de validar con Graph.
setTimeout(renovarSuscripcionGraph, 15_000).unref();
const intervaloSuscripciones = setInterval(renovarSuscripcionGraph, 30 * 60_000);
intervaloSuscripciones.unref();

// Worker M365: procesa el outbox cada 5 s, fuera del request HTTP.
// shortcut: worker in-process; extraer a un proceso/pod separado si el volumen crece.
const intervaloWorker = setInterval(() => {
  void procesarLote({
    cliente: clienteM365,
    outbox,
    workspace: repoM365,
    guardarResultado,
    moverCv: (id, cv) => servicioM365.moverCv(id, cv),
    agendarEntrevista: async (id, fecha, hora, organizador) => {
      await servicioM365.crearReunionEntrevista(id, fecha, hora, organizador);
    },
    procesarTranscripcion: (meetingId, transcriptId) =>
      servicioM365.procesarTranscripcionNotificada(meetingId, transcriptId),
    generarDocumentosFamilia: (id) => servicioM365.generarDocumentosFamilia(id),
  }).catch((error) => console.error('Worker M365:', error instanceof Error ? error.message : error));
}, 5_000);
intervaloWorker.unref();

// Worker de correo: mismo proceso, sin pod adicional.
// shortcut: worker in-process; extraer a un proceso separado si el volumen crece.
const intervaloCorreo = setInterval(() => {
  void notificaciones.procesar(20)
    .catch((error) => console.error('Worker correo:', error instanceof Error ? error.message : error));
}, 15_000);
intervaloCorreo.unref();

// Recordatorio de entrevistas del día siguiente. Corre cada hora: el envío
// real lo hace la cola de mensajes.
// shortcut: un solo pod; con réplicas hace falta un lock en Postgres.
const intervaloRecordatorios = setInterval(() => {
  void recordarEntrevistas().catch((error) => console.error('Worker recordatorios:', error instanceof Error ? error.message : error));
}, 60 * 60_000);
intervaloRecordatorios.unref();

async function recordarEntrevistas() {
  const pendientes = await solicitudes.listarRecordatorios();
  for (const entrevista of pendientes) {
    await notificaciones.encolar({
      plantilla: 'recordatorio_entrevista',
      destinatario: entrevista.correo,
      candidatoId: entrevista.candidatoId,
      solicitudId: entrevista.id,
      datos: {
        nombre: entrevista.nombre,
        cargo: entrevista.cargo,
        fecha: entrevista.fecha,
        hora: entrevista.hora,
        enlace: entrevista.enlace,
      },
      metadata: { clave: entrevista.fecha },
    });
    await solicitudes.marcarRecordatorioEnviado(entrevista.id);
  }
  if (pendientes.length) console.info(`Recordatorios de entrevista encolados: ${pendientes.length}`);
}

// Aviso interno diario si la cola acumuló errores.
let alertaEnviada = '';
const intervaloAlerta = setInterval(() => {
  void alertarErrores().catch((error) => console.error('Worker alertas:', error instanceof Error ? error.message : error));
}, 60 * 60_000);
intervaloAlerta.unref();

async function alertarErrores() {
  const hoy = new Date().toISOString().slice(0, 10);
  if (alertaEnviada === hoy || !config.mailReplyTo) return;
  const { errores } = await notificaciones.resumen();
  if (!errores) return;
  alertaEnviada = hoy;
  await notificaciones.encolar({
    plantilla: 'alerta_correos',
    destinatario: config.mailReplyTo,
    datos: { codigo: String(errores), detalle: 'Revisa la cola y reenvía los que correspondan.' },
    metadata: { clave: hoy },
  });
}

async function listarSolicitudesPlanner() {
  return consultar<{ id: string; plannerTaskId: string; etapa: string }>(
    `select id, planner_task_id as "plannerTaskId", etapa_planner as "etapa"
       from public.solicitudes
      where planner_task_id is not null and resultado_proceso is null`,
  );
}

async function guardarEtapa(id: string, etapa: string, estado: string) {
  await consultar(
    `update public.solicitudes
        set etapa_planner = $2, estado = $3, actualizado_en = now()
      where id = $1
        and resultado_proceso is null
        and ($3 <> 'En proceso' or responsable_id is not null)
        and ($2 <> 'Entrevista Agendada' or fecha_entrevista is not null)
        and ($2 <> 'Entrevista Realizada' or (
          fecha_entrevista is not null
          and fecha_entrevista <= (now() at time zone 'America/Santiago')::date
        ))
        and ($2 <> 'Informe enviado' or exists (
          select 1 from public.evaluaciones e
           where e.solicitud_id = solicitudes.id and e.estado = 'Completada'
        ))`,
    [id, etapa, estado],
  );
}

// Sync cada 60 s: refleja cambios de Planner y avanza el delta de SharePoint.
const intervaloSync = setInterval(() => {
  void sincronizarPlanner({
    cliente: clienteM365,
    workspace: repoM365,
    listarSolicitudesPlanner,
    guardarEtapa,
  }).catch((error) => console.error('Sync Planner:', error instanceof Error ? error.message : error));
  void sincronizarDelta({ cliente: clienteM365, workspace: repoM365 })
    .catch((error) => console.error('Sync SharePoint:', error instanceof Error ? error.message : error));
}, 60_000);
intervaloSync.unref();

// Transcripción + IA y reconciliación de carpetas/tareas: sin botones.
const intervaloEntrevistas = setInterval(() => {
  void servicioM365.procesarPendientes()
    .catch((error) => console.error('Worker entrevistas:', error instanceof Error ? error.message : error));
  void servicioM365.reconciliar()
    .catch((error) => console.error('Reconciliación M365:', error instanceof Error ? error.message : error));
}, 5 * 60_000);
intervaloEntrevistas.unref();

let cerrando = false;

async function cerrar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  console.log(`Recibido ${senal}: cerrando servidor...`);

  const forzar = setTimeout(() => {
    console.error('No se pudo cerrar a tiempo; saliendo de forma forzada.');
    process.exit(1);
  }, 10_000);
  forzar.unref();

  server.close(async () => {
    try {
      await cerrarPool();
    } catch (error) {
      console.error('Error cerrando el pool de PostgreSQL:', error);
    } finally {
      clearTimeout(forzar);
      process.exit(0);
    }
  });

  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => void cerrar('SIGTERM'));
process.on('SIGINT', () => void cerrar('SIGINT'));

process.on('unhandledRejection', (motivo) => {
  console.error('Promesa rechazada sin manejar:', motivo);
});

process.on('uncaughtException', (error) => {
  console.error('Excepción no controlada:', error);
  void cerrar('uncaughtException');
});
