// Procesos en SharePoint: la lista es la fuente de verdad de candidato, etapa,
// responsable, carpeta y tarea. Postgres solo se usa para la importación inicial.
import { HttpError, noEncontrado } from '../../errores.js';
import type { ClienteM365, NuevoProceso, ProcesoSharePoint, WorkspaceM365 } from '../m365/m365.model.js';
import type { RepoM365 } from '../m365/m365.repository.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';

interface Deps {
  cliente: ClienteM365;
  workspace: RepoM365;
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
}

async function exigirWorkspace(repo: RepoM365): Promise<WorkspaceM365> {
  const workspace = await repo.obtener();
  if (!workspace) throw new HttpError(409, 'Configura el workspace de Microsoft 365');
  return workspace;
}

export function crearServicioProcesos({ cliente, workspace, solicitudes, candidatos }: Deps) {
  async function lista() {
    return cliente.listarProcesos(await exigirWorkspace(workspace));
  }

  async function crearDesdeSolicitud(id: string, existentes?: ProcesoSharePoint[]) {
    const solicitud = await solicitudes.obtener(id);
    if (!solicitud) throw noEncontrado('Solicitud');
    const candidato = await candidatos.obtener(solicitud.candidatoId);
    if (!candidato) throw noEncontrado('Candidato');
    const yaExiste = (existentes ?? await lista()).some((p) => p.uuid === solicitud.id);
    if (yaExiste) return null;
    const datos: NuevoProceso = {
      uuid: solicitud.id,
      candidatoId: solicitud.candidatoId,
      candidatoNombre: solicitud.candidatoNombre,
      correo: candidato.correo,
      telefono: candidato.telefono,
      cargo: solicitud.cargo,
      familia: solicitud.familia,
      fechaSolicitud: solicitud.fechaSolicitud,
      estado: solicitud.estado,
      etapaPlanner: solicitud.etapaPlanner,
      fechaEntrevista: solicitud.fechaEntrevista,
      horaEntrevista: solicitud.horaEntrevista,
      teamsMeetingId: solicitud.teamsMeetingId,
      joinWebUrl: solicitud.joinWebUrl,
      transcriptStatus: solicitud.transcriptStatus,
      responsableId: solicitud.responsableId,
      responsableNombre: solicitud.responsableNombre,
      observaciones: solicitud.observaciones,
      sharepointFolderId: solicitud.sharepointFolderId,
      sharepointFolderUrl: solicitud.sharepointFolderUrl,
      plannerTaskId: solicitud.plannerTaskId,
      informeIaEstado: solicitud.informeIaEstado,
      puntaje: null,
      categoria: solicitud.categoria,
    };
    return cliente.crearProceso(await exigirWorkspace(workspace), datos);
  }

  return {
    listar: async () => lista(),

    async obtener(itemId: string) {
      const proceso = (await lista()).find((p) => p.itemId === itemId || p.uuid === itemId);
      if (!proceso) throw noEncontrado('Proceso');
      return proceso;
    },

    async importar() {
      const locales = await solicitudes.listar({ limit: 500 });
      const existentes = await lista();
      let creados = 0;
      for (const solicitud of locales) {
        const creado = await crearDesdeSolicitud(solicitud.id, existentes);
        if (creado) {
          existentes.push(creado);
          creados += 1;
        }
      }
      return { creados, total: existentes.length };
    },

    crearDesdeSolicitud,
  };
}

export type ServicioProcesos = ReturnType<typeof crearServicioProcesos>;
