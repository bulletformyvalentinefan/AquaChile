// Llamadas al backend para la integración Microsoft 365.
import type {
  ArchivoM365,
  DatosWorkspaceM365,
  EstadoM365,
  ItemM365,
  ReunionM365,
  ResultadoConexionM365,
  Solicitud,
  TableroM365,
  TareaM365,
  WorkspaceM365,
} from '../lib/types';
import { pedir, query } from './cliente';

export const apiM365 = {
  estado: () => pedir<EstadoM365>('/api/m365/estado'),

  guardar: (datos: DatosWorkspaceM365) =>
    pedir<WorkspaceM365>('/api/m365/workspace', {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),

  probar: () => pedir<ResultadoConexionM365>('/api/m365/probar', { method: 'POST' }),

  sincronizarEquipo: () =>
    pedir<{ grupo: string; total: number; agregados: string[]; errores: { correo: string; error: string }[] }>(
      '/api/m365/equipo/sincronizar',
      { method: 'POST' },
    ),

  tareas: () => pedir<TareaM365[]>('/api/m365/planner/tareas'),

  tablero: () => pedir<TableroM365>('/api/m365/planner/tablero'),

  archivos: (ruta: string, solicitudId?: string) =>
    pedir<ArchivoM365[]>(`/api/m365/archivos${query({ ruta, solicitudId })}`),

  items: (ruta: string) => pedir<ItemM365[]>(`/api/m365/sharepoint/items${query({ ruta })}`),

  reuniones: (desde?: string, hasta?: string) =>
    pedir<ReunionM365[]>(`/api/m365/reuniones${query({ desde, hasta })}`),

  sincronizarSolicitud: (id: string) =>
    pedir<{ id: string; operation: string; status: string }>(
      `/api/m365/solicitudes/${id}/sincronizar`,
      { method: 'POST' },
    ),

  enviarCorreoSolicitud: (id: string) =>
    pedir<{ id: string; operation: string; status: string }>(
      `/api/m365/solicitudes/${id}/enviar-correo`,
      { method: 'POST' },
    ),

  agendar: (id: string, fecha: string, hora: string) =>
    pedir<{ solicitud: Solicitud; joinWebUrl: string | null }>(
      `/api/m365/solicitudes/${id}/agendar`,
      { method: 'POST', body: JSON.stringify({ fecha, hora }) },
    ),

  generarInforme: (id: string) =>
    pedir<{ nombreOriginal: string; url: string | null }>(
      `/api/m365/solicitudes/${id}/generar-informe`,
      { method: 'POST' },
    ),

  procesarTranscripcion: (id: string) =>
    pedir<{ estado: string; url: string | null }>(
      `/api/m365/solicitudes/${id}/transcripcion`,
      { method: 'POST' },
    ),

  generarInformeIA: (id: string) =>
    pedir<{ nombreOriginal: string; url: string | null }>(
      `/api/m365/solicitudes/${id}/generar-informe-ia`,
      { method: 'POST' },
    ),
};
