// Reportes calculados en la base de datos (cursores anidados y funciones PL/pgSQL).
import { pedir } from './cliente';

export interface FilaReporte {
  familia: string;
  cargo: string;
  candidatos: number;
  evaluados: number;
  puntajePromedio: number | null;
  nombres: string[];
}

export const apiReportes = {
  porFamilia: () => pedir<FilaReporte[]>('/api/reportes/familias'),
};
