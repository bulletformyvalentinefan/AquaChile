// Panel de inicio según el alcance del rol.
import type { EstadoRequisicion } from '../s1/s1.model.js';

export interface IndicadoresGlobales {
  totalCandidatos: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  postulacionesPendientes: number;
  sinResponsable: number;
  estancadas: number;
  contratados: number;
  rechazados: number;
  desistidos: number;
  sinResultado: number;
  tiempoPromedioCierreDias: number;
  tiempoPromedioContratacionDias: number;
  tiempoPromedioEtapaDias: number;
  postulacionesNoCumplenFiltro: number;
}

export interface IndicadoresEvaluador {
  asignadas: number;
  enProceso: number;
  entrevistasSemana: number;
  evaluacionesCompletadas: number;
}

export interface RequisicionResumen {
  id: string;
  codigo: string;
  titulo: string;
  cargo: string;
  estado: EstadoRequisicion;
  creadoEn: string;
}

export interface DashboardGlobal {
  alcance: 'global';
  indicadores: IndicadoresGlobales;
}

export interface DashboardEvaluador {
  alcance: 'asignado';
  indicadores: IndicadoresEvaluador;
}

export interface DashboardJefatura {
  alcance: 'jefatura';
  indicadores: Omit<IndicadoresGlobales, 'postulacionesPendientes' | 'sinResponsable' | 'estancadas'>;
  requisiciones: {
    total: number;
    enRevision: number;
    publicadas: number;
    cerradas: number;
    items: RequisicionResumen[];
  };
}

export type PanelDashboard = DashboardGlobal | DashboardEvaluador | DashboardJefatura;
