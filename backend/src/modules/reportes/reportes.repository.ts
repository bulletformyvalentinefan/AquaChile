// Reportes calculados por funciones PL/pgSQL (cursores anidados y arreglos).
import type { Consultar } from '../../db.js';
import { HttpError } from '../../errores.js';

export interface FilaReporte {
  familia: string;
  cargo: string;
  candidatos: number;
  evaluados: number;
  puntajePromedio: number | null;
  nombres: string[];
}

export interface RepoReportes {
  /** pkg_reclutamiento.reporte_por_familia(): cursor por familia y cursor con parámetro por cargo. */
  porFamilia(): Promise<FilaReporte[]>;
  /** pkg_reclutamiento.puntaje_candidato(): lanza AQ002 si no hay evaluaciones completadas. */
  puntaje(candidatoId: string): Promise<number>;
}

export function crearRepoReportes(consultar: Consultar): RepoReportes {
  return {
    async porFamilia() {
      const filas = await consultar<Omit<FilaReporte, 'puntajePromedio'> & { puntaje_promedio: string | null }>(
        'select familia, cargo, candidatos, evaluados, puntaje_promedio, nombres from pkg_reclutamiento.reporte_por_familia()',
      );
      return filas.map(({ puntaje_promedio, ...resto }) => ({
        ...resto,
        puntajePromedio: puntaje_promedio === null ? null : Number(puntaje_promedio),
      }));
    },

    async puntaje(candidatoId) {
      try {
        const [f] = await consultar<{ puntaje: string }>('select pkg_reclutamiento.puntaje_candidato($1) as puntaje', [candidatoId]);
        return Number(f.puntaje);
      } catch (error) {
        // AQ002: excepción definida por el usuario (candidato sin evaluaciones).
        if ((error as { code?: string }).code === 'AQ002') {
          throw new HttpError(404, 'El candidato no tiene evaluaciones completadas');
        }
        throw error;
      }
    },
  };
}
