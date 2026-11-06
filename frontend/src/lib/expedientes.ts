// Adaptador: traduce las Solicitudes de la API al diseño de Planner/Archivos.
import { ETAPAS_PLANNER } from './catalogos';
import type { EtapaPlanner, Solicitud } from './types';

export const COLUMNAS = ETAPAS_PLANNER;
export type Columna = EtapaPlanner;

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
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

export function mesDe(fecha: string): string {
  const [anio, mes] = fecha.slice(0, 7).split('-');
  const i = Number(mes) - 1;
  return i >= 0 && i < 12 ? `${MESES[i]} ${anio}` : 'Sin fecha';
}

export function aExpediente(s: Solicitud): Expediente {
  return {
    id: s.id,
    nombre: s.candidatoNombre,
    cargo: s.cargo,
    familia: s.familia,
    responsable: s.responsableNombre ?? 'Sin asignar',
    mes: mesDe(s.fechaSolicitud),
    columna: s.etapaPlanner,
    fechaEntrevista: s.fechaEntrevista ?? '',
    categoria: s.categoria ?? '',
    notas: s.observaciones,
    estado: s.estado,
    solicitud: s,
  };
}

export function aExpedientes(lista: Solicitud[]): Expediente[] {
  return lista.map(aExpediente);
}
