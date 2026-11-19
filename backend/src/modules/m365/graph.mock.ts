// Datos simulados para construir y demostrar sin tenant de Microsoft 365.
import type { ClienteM365, ItemDrive, ReunionTeams, TareaPlanner } from './m365.model.js';

const TAREAS: TareaPlanner[] = [
  {
    id: 'tarea-demo-1',
    titulo: 'Evaluación psicolaboral · Operador de planta',
    bucketId: 'bucket-recibida',
    bucketNombre: 'Evaluación Recibida',
    porcentaje: 0,
    inicio: '2026-11-18T00:00:00Z',
    vencimiento: '2026-11-25T00:00:00Z',
    creado: '2026-11-18T12:00:00Z',
  },
  {
    id: 'tarea-demo-2',
    titulo: 'Entrevista · Jefe de turno',
    bucketId: 'bucket-agendada',
    bucketNombre: 'Entrevista Agendada',
    porcentaje: 50,
    inicio: '2026-11-19T00:00:00Z',
    vencimiento: '2026-11-21T00:00:00Z',
    creado: '2026-11-17T09:30:00Z',
  },
  {
    id: 'tarea-demo-3',
    titulo: 'Informe · Analista de calidad',
    bucketId: 'bucket-informe',
    bucketNombre: 'Informe enviado',
    porcentaje: 100,
    inicio: '2026-11-10T00:00:00Z',
    vencimiento: '2026-11-15T00:00:00Z',
    creado: '2026-11-10T15:10:00Z',
  },
];

const ITEMS: ItemDrive[] = [
  {
    id: 'item-demo-1',
    nombre: 'Pérez_Juan - Operador de planta',
    esCarpeta: true,
    tamano: null,
    url: 'https://demo.sharepoint.com/sites/Reclutamiento/Evaluaciones/Operador',
    modificado: '2026-11-18T10:00:00Z',
  },
  {
    id: 'item-demo-2',
    nombre: 'CV - Juan Pérez.pdf',
    esCarpeta: false,
    tamano: 812_345,
    url: 'https://demo.sharepoint.com/sites/Reclutamiento/Evaluaciones/Operador/CV.pdf',
    modificado: '2026-11-18T10:05:00Z',
  },
  {
    id: 'item-demo-3',
    nombre: 'Informe psicolaboral.xlsx',
    esCarpeta: false,
    tamano: 92_120,
    url: 'https://demo.sharepoint.com/sites/Reclutamiento/Evaluaciones/Operador/Informe.xlsx',
    modificado: '2026-11-18T11:20:00Z',
  },
];

const REUNIONES: ReunionTeams[] = [
  {
    id: 'reunion-demo-1',
    asunto: 'Entrevista psicolaboral · Juan Pérez',
    inicio: '2026-11-20T14:00:00Z',
    fin: '2026-11-20T15:00:00Z',
    urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo-1',
    urlWeb: 'https://outlook.office365.com/calendar/item/demo-1',
  },
  {
    id: 'reunion-demo-2',
    asunto: 'Entrevista técnica · Jefe de turno',
    inicio: '2026-11-21T16:30:00Z',
    fin: '2026-11-21T17:15:00Z',
    urlReunion: 'https://teams.microsoft.com/l/meetup-join/demo-2',
    urlWeb: 'https://outlook.office365.com/calendar/item/demo-2',
  },
];

export function crearClienteM365Mock(): ClienteM365 {
  return {
    async probar() {
      return {
        ok: true,
        modo: 'mock',
        comprobaciones: [
          { nombre: 'Autenticación', ok: true, detalle: 'Simulación: no se consultó Microsoft 365.' },
          { nombre: 'Sitio', ok: true, detalle: 'Sitio de demostración.' },
          { nombre: 'Biblioteca', ok: true, detalle: 'Biblioteca Evaluaciones.' },
          { nombre: 'Planner', ok: true, detalle: 'Plan de demostración.' },
          { nombre: 'Teams', ok: true, detalle: 'Calendario de demostración.' },
        ],
      };
    },
    async listarTareas() {
      return TAREAS;
    },
    async listarItems() {
      return ITEMS;
    },
    async listarReuniones() {
      return REUNIONES;
    },
  };
}
