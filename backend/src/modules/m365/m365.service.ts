// Reglas de la integración M365: configuración, lecturas y sincronización.
import { HttpError, noEncontrado } from '../../errores.js';
import * as XLSX from 'xlsx';
import {
  normalizarRuta,
  rangoReuniones,
  type ClienteM365,
  type DatosWorkspaceM365,
  type WorkspaceM365,
} from './m365.model.js';
import { PREGUNTAS_POR_FAMILIA } from './familias-preguntas.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoDocumentos } from '../documentos/documentos.repository.js';
import type { RepoEvaluaciones } from '../evaluaciones/evaluaciones.repository.js';

interface Deps {
  repo: RepoM365;
  outbox: RepoOutbox;
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  documentos: RepoDocumentos;
  evaluaciones: RepoEvaluaciones;
  cliente: ClienteM365;
  credencialesConfiguradas: boolean;
}

function urlTarea(workspace: WorkspaceM365, tareaId: string): string {
  const params = new URLSearchParams({ planId: workspace.plannerPlanId ?? '' });
  if (workspace.plannerGroupId) params.set('groupId', workspace.plannerGroupId);
  params.set('taskId', tareaId);
  return `https://tasks.office.com/${workspace.tenantDominio}/Home/Planner/#/plantaskboard?${params.toString()}`;
}

export function crearServicioM365({ repo, outbox, solicitudes, candidatos, documentos, evaluaciones, cliente, credencialesConfiguradas }: Deps) {
  async function exigirWorkspace(): Promise<WorkspaceM365> {
    const workspace = await repo.obtener();
    if (!workspace) {
      throw new HttpError(409, 'Configura el workspace de Microsoft 365 antes de consultar datos');
    }
    return workspace;
  }

  async function carpetaDe(solicitudId: string): Promise<{ workspace: WorkspaceM365; folderId: string }> {
    const workspace = await exigirWorkspace();
    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) throw noEncontrado('Solicitud');
    if (solicitud.sharepointFolderId) return { workspace, folderId: solicitud.sharepointFolderId };

    const carpeta = await cliente.crearCarpeta(workspace, `${solicitud.candidatoNombre} - ${solicitud.cargo}`);
    await solicitudes.marcarSync(solicitudId, {
      sharepointFolderId: carpeta.id,
      sharepointFolderUrl: carpeta.webUrl,
    });
    return { workspace, folderId: carpeta.id };
  }

  return {
    async estado() {
      return {
        credencialesConfiguradas,
        workspace: await repo.obtener(),
      };
    },

    guardar: (datos: DatosWorkspaceM365) => repo.guardar(datos),

    async probar() {
      return cliente.probar(await exigirWorkspace());
    },

    async tareas() {
      const workspace = await exigirWorkspace();
      if (!workspace.plannerPlanId) {
        throw new HttpError(409, 'Configura el plan de Planner en el workspace');
      }
      const tareas = await cliente.listarTareas(workspace);
      return tareas.map((tarea) => ({ ...tarea, url: urlTarea(workspace, tarea.id) }));
    },

    async items(ruta: string) {
      const workspace = await exigirWorkspace();
      return cliente.listarItems(workspace, normalizarRuta(ruta));
    },

    async reuniones(desde?: string, hasta?: string) {
      const workspace = await exigirWorkspace();
      if (!workspace.organizerId) {
        throw new HttpError(409, 'Configura el organizador de Teams en el workspace');
      }
      const rango = rangoReuniones(desde, hasta);
      return cliente.listarReuniones(workspace, rango.desde, rango.hasta);
    },

    // Encuela la carpeta de SharePoint y la tarea de Planner para una solicitud.
    // El worker las crea después, sin bloquear el request.
    async sincronizarSolicitud(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const titulo = `${solicitud.candidatoNombre} - ${solicitud.cargo}`;
      const carpeta = await outbox.encolar(id, 'crear_carpeta_sharepoint', { nombre: titulo });
      const tarea = await outbox.encolar(id, 'crear_tarea_planner', { titulo, etapa: solicitud.etapaPlanner });
      return { carpeta, tarea };
    },

    // Encuela el envío del informe al correo del candidato.
    async enviarCorreoSolicitud(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');
      return outbox.encolar(id, 'enviar_correo', {
        para: candidato.correo,
        asunto: `Informe de selección — ${solicitud.cargo}`,
        cuerpo: `Hola ${candidato.nombre}, tu informe de selección para ${solicitud.cargo} está listo.`,
      });
    },

    // Agenda la entrevista: crea el evento de Teams, guarda el enlace y encola
    // la carpeta de SharePoint y la tarea de Planner.
    async agendar(id: string, fecha: string, hora: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const candidato = await candidatos.obtener(solicitud.candidatoId);
      if (!candidato) throw noEncontrado('Candidato');

      const workspace = await exigirWorkspace();
      const h = Number(hora.split(':')[0]);
      const finHora = hora.replace(/^\d{2}/, String((h + 1) % 24).padStart(2, '0'));
      const reunion = await cliente.crearReunion(workspace, {
        asunto: `Entrevista - ${solicitud.candidatoNombre} - ${solicitud.cargo}`,
        inicio: `${fecha}T${hora}:00`,
        fin: `${fecha}T${finHora}:00`,
        invitados: [candidato.correo],
      });

      await solicitudes.marcarReunion(id, {
        fechaEntrevista: fecha,
        horaEntrevista: hora,
        teamsMeetingId: reunion.id,
        joinWebUrl: reunion.joinUrl,
      });

      const titulo = `${solicitud.candidatoNombre} - ${solicitud.cargo}`;
      await outbox.encolar(id, 'crear_carpeta_sharepoint', { nombre: titulo });
      await outbox.encolar(id, 'crear_tarea_planner', { titulo, etapa: 'Entrevista Agendada' });

      return { solicitud: await solicitudes.obtener(id), joinWebUrl: reunion.joinUrl };
    },

    // Genera el informe Excel con los datos de la evaluación y las preguntas
    // propuestas para la familia, y lo sube a la carpeta de SharePoint.
    async generarInforme(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      const lista = await evaluaciones.listar(id);
      const evaluacion = lista.find((e) => e.estado === 'Completada') ?? lista[0] ?? null;
      const preguntas = PREGUNTAS_POR_FAMILIA[solicitud.familia] ?? [];

      const filas: (string | number)[][] = [
        ['Informe de evaluación psicolaboral'],
        ['Candidato', solicitud.candidatoNombre],
        ['Cargo', solicitud.cargo],
        ['Familia', solicitud.familia],
        ['Fecha', new Date().toISOString().slice(0, 10)],
        ['Resultado', evaluacion?.resultado ?? 'Pendiente'],
        ['Observaciones', evaluacion?.observaciones ?? ''],
        [],
        ['Preguntas de entrevista', 'Notas'],
        ...preguntas.map((pregunta) => [pregunta, '']),
      ];

      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), 'Informe');
      const buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

      const { workspace, folderId } = await carpetaDe(id);
      const nombre = `Informe - ${solicitud.candidatoNombre}.xlsx`;
      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const item = await cliente.subirArchivo(workspace, folderId, nombre, buffer, mime);

      return documentos.guardar({
        solicitudId: id,
        tipo: 'informe',
        nombreOriginal: nombre,
        mime,
        bytes: buffer.length,
        url: item.url,
        proveedor: 'sharepoint',
        itemId: item.id,
        textoExtraido: null,
        creadoPor: null,
      });
    },

    // Descarga la transcripción VTT de la reunión de Teams y la guarda en la
    // carpeta de SharePoint. Si aún no está lista, deja el estado pendiente.
    async procesarTranscripcion(id: string) {
      const solicitud = await solicitudes.obtener(id);
      if (!solicitud) throw noEncontrado('Solicitud');
      if (!solicitud.teamsMeetingId) throw new HttpError(409, 'La solicitud no tiene reunión de Teams');
      const workspace = await exigirWorkspace();

      const transcripciones = await cliente.listarTranscripciones(workspace, solicitud.teamsMeetingId);
      if (transcripciones.length === 0) return { estado: 'pendiente' as const, url: null };

      const vtt = await cliente.descargarTranscripcion(workspace, solicitud.teamsMeetingId, transcripciones[0].id);
      const { folderId } = await carpetaDe(id);
      const item = await cliente.subirArchivo(workspace, folderId, 'transcripcion.vtt', Buffer.from(vtt), 'text/vtt');
      await solicitudes.marcarTranscripcion(id, { status: 'disponible', url: item.url });
      return { estado: 'disponible' as const, url: item.url };
    },
  };
}

export type ServicioM365 = ReturnType<typeof crearServicioM365>;
