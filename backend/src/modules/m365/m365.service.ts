// Reglas de la integración M365: configuración, lecturas y sincronización.
import { HttpError, noEncontrado } from '../../errores.js';
import {
  normalizarRuta,
  rangoReuniones,
  type ClienteM365,
  type DatosWorkspaceM365,
  type WorkspaceM365,
} from './m365.model.js';
import type { RepoM365 } from './m365.repository.js';
import type { RepoOutbox } from './outbox.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';

interface Deps {
  repo: RepoM365;
  outbox: RepoOutbox;
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  cliente: ClienteM365;
  credencialesConfiguradas: boolean;
}

function urlTarea(workspace: WorkspaceM365, tareaId: string): string {
  const params = new URLSearchParams({ planId: workspace.plannerPlanId ?? '' });
  if (workspace.plannerGroupId) params.set('groupId', workspace.plannerGroupId);
  params.set('taskId', tareaId);
  return `https://tasks.office.com/${workspace.tenantDominio}/Home/Planner/#/plantaskboard?${params.toString()}`;
}

export function crearServicioM365({ repo, outbox, solicitudes, candidatos, cliente, credencialesConfiguradas }: Deps) {
  async function exigirWorkspace(): Promise<WorkspaceM365> {
    const workspace = await repo.obtener();
    if (!workspace) {
      throw new HttpError(409, 'Configura el workspace de Microsoft 365 antes de consultar datos');
    }
    return workspace;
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
  };
}

export type ServicioM365 = ReturnType<typeof crearServicioM365>;
