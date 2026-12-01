// Acceso a datos de evaluaciones (RF09). El servicio solo conoce la interfaz.
import type { Consultar } from '../../db.js';
import type { CambiosEvaluacion, Evaluacion, NuevaEvaluacion } from './evaluaciones.model.js';

export interface RepoEvaluaciones {
  listar(solicitudId?: string): Promise<Evaluacion[]>;
  listarPorResponsable(responsableId: string): Promise<Evaluacion[]>;
  listarPorJefatura(jefaturaId: string): Promise<Evaluacion[]>;
  obtener(id: string): Promise<Evaluacion | null>;
  crear(datos: NuevaEvaluacion): Promise<Evaluacion>;
  actualizar(id: string, cambios: CambiosEvaluacion): Promise<Evaluacion | null>;
}

const SELECT = `
  select e.id, e.solicitud_id as "solicitudId",
         to_char(e.fecha_evaluacion, 'YYYY-MM-DD') as "fechaEvaluacion",
         e.resultado, e.observaciones, e.competencias, e.estado,
         e.creado_en as "creadoEn", e.actualizado_en as "actualizadoEn"
    from evaluaciones e`;

// Campo del modelo → columna en la tabla (solo los editables).
const COLUMNAS: Record<string, string> = {
  fechaEvaluacion: 'fecha_evaluacion',
  resultado: 'resultado',
  observaciones: 'observaciones',
  competencias: 'competencias',
  estado: 'estado',
};

export function crearRepoEvaluaciones(consultar: Consultar): RepoEvaluaciones {
  const repo: RepoEvaluaciones = {
    async listar(solicitudId) {
      const where = solicitudId ? ' where e.solicitud_id = $1' : '';
      return consultar<Evaluacion>(`${SELECT}${where} order by e.creado_en desc`, solicitudId ? [solicitudId] : []);
    },

    async listarPorResponsable(responsableId) {
      return consultar<Evaluacion>(
        `${SELECT} join solicitudes s on s.id = e.solicitud_id
          where s.responsable_id = $1 order by e.creado_en desc`,
        [responsableId],
      );
    },

    async listarPorJefatura(jefaturaId) {
      return consultar<Evaluacion>(
        `${SELECT} join solicitudes s on s.id = e.solicitud_id
          join requisiciones r on r.solicitante_id = $1
            and lower(trim(r.cargo)) = lower(trim(s.cargo))
          order by e.creado_en desc`,
        [jefaturaId],
      );
    },

    async obtener(id) {
      const [fila] = await consultar<Evaluacion>(`${SELECT} where e.id = $1`, [id]);
      return fila ?? null;
    },

    async crear(d) {
      const [{ id }] = await consultar<{ id: string }>(
        `insert into evaluaciones (solicitud_id, fecha_evaluacion, resultado, observaciones, competencias, estado)
         values ($1, coalesce($2::date, (now() at time zone 'America/Santiago')::date), $3, $4, $5, $6) returning id`,
        [d.solicitudId, d.fechaEvaluacion ?? null, d.resultado, d.observaciones, JSON.stringify(d.competencias ?? []), d.estado],
      );
      return (await repo.obtener(id))!;
    },

    async actualizar(id, cambios) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const sets = Object.entries(cambios)
        .filter(([campo, valor]) => valor !== undefined && COLUMNAS[campo])
        .map(([campo, valor]) => `${COLUMNAS[campo]} = ${p(campo === 'competencias' ? JSON.stringify(valor) : valor)}`);
      const filas = await consultar<{ id: string }>(
        `update evaluaciones set ${[...sets, 'actualizado_en = now()'].join(', ')} where id = ${p(id)} returning id`,
        params,
      );
      return filas.length ? repo.obtener(id) : null;
    },
  };
  return repo;
}
