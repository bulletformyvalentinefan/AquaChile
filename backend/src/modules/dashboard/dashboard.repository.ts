// Indicadores del dashboard (RF10) calculados en una sola consulta SQL.
import type { Consultar } from '../../db.js';

export interface Indicadores {
  totalCandidatos: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
}

export interface RepoDashboard {
  obtener(): Promise<Indicadores>;
}

const SQL = `
  select
    (select count(*) from candidatos)::int as "totalCandidatos",
    (select count(*) from solicitudes where estado = 'Pendiente')::int as "pendientes",
    (select count(*) from solicitudes where estado = 'En proceso')::int as "enProceso",
    (select count(*) from evaluaciones where estado = 'Completada')::int as "finalizadas"`;

export function crearRepoDashboard(consultar: Consultar): RepoDashboard {
  return {
    async obtener() {
      const [fila] = await consultar<Indicadores>(SQL);
      return fila;
    },
  };
}
