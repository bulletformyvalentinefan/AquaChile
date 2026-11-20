// Persistencia del workspace M365. Es una sola fila (id = 1).
import type { Consultar } from '../../db.js';
import type { DatosWorkspaceM365, WorkspaceM365 } from './m365.model.js';

const COLUMNAS = `
  id,
  nombre,
  tenant_dominio   as "tenantDominio",
  site_id          as "siteId",
  drive_id         as "driveId",
  planner_group_id as "plannerGroupId",
  planner_plan_id  as "plannerPlanId",
  organizer_id     as "organizerId",
  sender_email     as "senderEmail",
  delta_link       as "deltaLink",
  creado_en        as "creadoEn",
  actualizado_en   as "actualizadoEn"
`;

export interface RepoM365 {
  obtener(): Promise<WorkspaceM365 | null>;
  guardar(datos: DatosWorkspaceM365): Promise<WorkspaceM365>;
  actualizarDeltaLink(link: string | null): Promise<void>;
}

export function crearRepoM365(consultar: Consultar): RepoM365 {
  return {
    async obtener() {
      const [fila] = await consultar<WorkspaceM365>(
        `select ${COLUMNAS} from public.workspace_m365 where id = 1`,
      );
      return fila ?? null;
    },

    async guardar(datos) {
      const [fila] = await consultar<WorkspaceM365>(
        `insert into public.workspace_m365
           (id, nombre, tenant_dominio, site_id, drive_id, planner_group_id, planner_plan_id, organizer_id, sender_email)
         values (1, $1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (id) do update set
           nombre = excluded.nombre,
           tenant_dominio = excluded.tenant_dominio,
           site_id = excluded.site_id,
           drive_id = excluded.drive_id,
           planner_group_id = excluded.planner_group_id,
           planner_plan_id = excluded.planner_plan_id,
           organizer_id = excluded.organizer_id,
           sender_email = excluded.sender_email,
           actualizado_en = now()
         returning ${COLUMNAS}`,
        [
          datos.nombre,
          datos.tenantDominio,
          datos.siteId,
          datos.driveId,
          datos.plannerGroupId ?? null,
          datos.plannerPlanId ?? null,
          datos.organizerId ?? null,
          datos.senderEmail ?? null,
        ],
      );
      return fila;
    },

    async actualizarDeltaLink(link) {
      await consultar(`update public.workspace_m365 set delta_link = $1 where id = 1`, [link]);
    },
  };
}
