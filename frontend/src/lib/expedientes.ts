// Adaptador: traduce las Solicitudes de la API al diseño de Planner/Archivos.
import { ETAPAS_PLANNER } from './catalogos';
import type { EtapaPlanner, Solicitud } from './types';

export const COLUMNAS = ETAPAS_PLANNER;
export type Columna = EtapaPlanner;

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export interface Expediente {
  id: string;
  nombre: string;
  cargo: string;
  familia: string;
  responsable: string;
  mes: string;
  columna: Columna;
  fechaEntrevista: string;
  categoria: string;
  notas: string;
  estado: Solicitud['estado'];
  solicitud: Solicitud;
}
