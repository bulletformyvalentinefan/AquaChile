// Reglas de la integración M365: configuración y lecturas de solo consulta.
import { HttpError } from '../../errores.js';
import {
  normalizarRuta,
  rangoReuniones,
  type ClienteM365,
  type DatosWorkspaceM365,
  type ModoM365,
  type WorkspaceM365,
} from './m365.model.js';
import type { RepoM365 } from './m365.repository.js';

interface Deps {
  repo: RepoM365;
  cliente: ClienteM365;
  modo: ModoM365;
  credencialesConfiguradas: boolean;
}

function urlTarea(workspace: WorkspaceM365, tareaId: string): string {
  const params = new URLSearchParams({ planId: workspace.plannerPlanId ?? '' });
  if (workspace.plannerGroupId) params.set('groupId', workspace.plannerGroupId);
  params.set('taskId', tareaId);
  return `https://tasks.office.com/${workspace.tenantDominio}/Home/Planner/#/plantaskboard?${params.toString()}`;
}

export function crearServicioM365({ repo, cliente, modo, credencialesConfiguradas }: Deps) {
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
        modo,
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
  };
}

export type ServicioM365 = ReturnType<typeof crearServicioM365>;
