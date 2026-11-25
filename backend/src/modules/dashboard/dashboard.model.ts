// Panel de inicio según el alcance del rol.
import type { EstadoRequisicion } from '../s1/s1.model.js';

export interface CargoNovedad {
  cargo: string;
  total: number;
}

export interface EntrevistaAgenda {
  id: string;
  candidatoNombre: string;
  cargo: string;
  fecha: string;
  hora: string;
  confirmacion: 'pendiente' | 'confirmada' | 'rechazada' | 'reagendar';
}

export interface IndicadoresOperacion {
  nuevasPostulaciones: number;
  sinResponsable: number;
  entrevistasHoy: number;
  estancadas: number;
  confirmacionesPendientes: number;
  cargosNuevos: CargoNovedad[];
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
  evaluacionesPendientes: number;
  entrevistasHoy: number;
  confirmacionesPendientes: number;
  estancadas: number;
  agenda: EntrevistaAgenda[];
}

export interface IndicadoresJefatura {
  requisicionesEnRevision: number;
  publicadas: number;
  postulacionesNuevas: number;
  cargosNuevos: CargoNovedad[];
}

export interface RequisicionResumen {
  id: string;
  codigo: string;
  titulo: string;
  cargo: string;
  estado: EstadoRequisicion;
  creadoEn: string;
  postulacionesNuevas?: number;
}

export interface DashboardGlobal {
  alcance: 'global';
  indicadores: IndicadoresOperacion;
}

export interface DashboardEvaluador {
  alcance: 'asignado';
  indicadores: IndicadoresEvaluador;
}

export interface DashboardJefatura {
  alcance: 'jefatura';
  indicadores: IndicadoresJefatura;
  requisiciones: {
    total: number;
    enRevision: number;
    publicadas: number;
    cerradas: number;
    items: RequisicionResumen[];
  };
}

export type PanelDashboard = DashboardGlobal | DashboardEvaluador | DashboardJefatura;
