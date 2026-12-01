// Agregados para la sección de estadísticas. Todo se calcula en SQL para no
// traer filas al frontend.
import type { Consultar } from '../../db.js';

export interface Conteo {
  etiqueta: string;
  total: number;
}

export interface PuntoMes {
  mes: string;
  creadas: number;
  finalizadas: number;
}

export interface CargaResponsable {
  nombre: string;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  total: number;
}

export interface CargoEstadistica {
  cargo: string;
  total: number;
  recomendados: number;
  diasPromedio: number;
}

export interface ResumenEstadisticas {
  totalSolicitudes: number;
  pendientes: number;
  enProceso: number;
  finalizadas: number;
  totalCandidatos: number;
  totalDocumentos: number;
  evaluacionesCompletadas: number;
  evaluacionesRecomendadas: number;
  diasPromedioCierre: number;
  postulacionesPendientes: number;
  postulacionesAceptadas: number;
  postulacionesRechazadas: number;
}

export interface Estadisticas {
  resumen: ResumenEstadisticas;
  porMes: PuntoMes[];
  embudo: Conteo[];
  porFamilia: Conteo[];
  porResponsable: CargaResponsable[];
  resultados: Conteo[];
  postulaciones: Conteo[];
  cargos: CargoEstadistica[];
  documentos: Conteo[];
}

export interface RepoEstadisticas {
  obtener(): Promise<Estadisticas>;
}

const RESUMEN = `
  select
    (select count(*) from public.solicitudes)::int as "totalSolicitudes",
    (select count(*) from public.solicitudes where estado = 'Pendiente')::int as "pendientes",
    (select count(*) from public.solicitudes where estado = 'En proceso')::int as "enProceso",
    (select count(*) from public.solicitudes where estado = 'Finalizada')::int as "finalizadas",
    (select count(*) from public.candidatos)::int as "totalCandidatos",
    (select count(*) from public.documentos)::int as "totalDocumentos",
    (select count(*) from public.evaluaciones where estado = 'Completada')::int as "evaluacionesCompletadas",
    (select count(*) from public.evaluaciones
      where estado = 'Completada' and resultado like 'Recomendado%')::int as "evaluacionesRecomendadas",
    (select coalesce(round(avg(e.fecha_evaluacion - s.fecha_solicitud)), 0)::int
       from public.evaluaciones e
       join public.solicitudes s on s.id = e.solicitud_id
      where e.estado = 'Completada') as "diasPromedioCierre",
    (select count(*) from public.postulaciones where estado = 'Pendiente')::int as "postulacionesPendientes",
    (select count(*) from public.postulaciones where estado = 'Aceptada')::int as "postulacionesAceptadas",
    (select count(*) from public.postulaciones where estado = 'Rechazada')::int as "postulacionesRechazadas"`;

// Últimos 12 meses, aunque no haya actividad en alguno.
const POR_MES = `
  with meses as (
    select generate_series(
      date_trunc('month', (now() at time zone 'America/Santiago')::date) - interval '11 months',
      date_trunc('month', (now() at time zone 'America/Santiago')::date),
      interval '1 month'
    )::date as mes
  )
  select
    to_char(m.mes, 'YYYY-MM') as mes,
    (select count(*) from public.solicitudes s
      where date_trunc('month', s.fecha_solicitud) = m.mes)::int as creadas,
    (select count(*) from public.evaluaciones e
      where e.estado = 'Completada'
        and date_trunc('month', e.fecha_evaluacion) = m.mes)::int as finalizadas
  from meses m
  order by m.mes`;

const EMBUDO = `
  select etapa_planner as etiqueta, count(*)::int as total
    from public.solicitudes
   group by etapa_planner
   order by case etapa_planner
     when 'Evaluación Recibida' then 1
     when 'Entrevista Agendada' then 2
     when 'Entrevista Realizada' then 3
     else 4 end`;

const POR_FAMILIA = `
  select familia as etiqueta, count(*)::int as total
    from public.solicitudes
   group by familia
   order by total desc, etiqueta`;

const POR_RESPONSABLE = `
  select coalesce(u.nombre, 'Sin asignar') as nombre,
         count(*) filter (where s.estado = 'Pendiente')::int as pendientes,
         count(*) filter (where s.estado = 'En proceso')::int as "enProceso",
         count(*) filter (where s.estado = 'Finalizada')::int as finalizadas,
         count(*)::int as total
    from public.solicitudes s
    left join public.usuarios u on u.id = s.responsable_id
   group by 1
   order by total desc, nombre`;

const RESULTADOS = `
  select resultado as etiqueta, count(*)::int as total
    from public.evaluaciones
   group by resultado
   order by case resultado
     when 'Recomendado' then 1
     when 'Recomendado con observaciones' then 2
     else 3 end`;

const POSTULACIONES = `
  select estado as etiqueta, count(*)::int as total
    from public.postulaciones
   group by estado
   order by case estado when 'Pendiente' then 1 when 'Aceptada' then 2 else 3 end`;

const CARGOS = `
  select s.cargo,
         count(*)::int as total,
         count(*) filter (where e.estado = 'Completada' and e.resultado like 'Recomendado%')::int as recomendados,
         coalesce(round(avg(e.fecha_evaluacion - s.fecha_solicitud)
           filter (where e.estado = 'Completada')), 0)::int as "diasPromedio"
    from public.solicitudes s
    left join public.evaluaciones e on e.solicitud_id = s.id
   group by s.cargo
   order by total desc, s.cargo
   limit 8`;

const DOCUMENTOS = `
  select tipo as etiqueta, count(*)::int as total
    from public.documentos
   group by tipo
   order by case tipo when 'cv' then 1 when 'entrevista' then 2 else 3 end`;

export function crearRepoEstadisticas(consultar: Consultar): RepoEstadisticas {
  return {
    async obtener() {
      const [resumen] = await consultar<ResumenEstadisticas>(RESUMEN);
      const [porMes, embudo, porFamilia, porResponsable, resultados, postulaciones, cargos, documentos] =
        await Promise.all([
          consultar<PuntoMes>(POR_MES),
          consultar<Conteo>(EMBUDO),
          consultar<Conteo>(POR_FAMILIA),
          consultar<CargaResponsable>(POR_RESPONSABLE),
          consultar<Conteo>(RESULTADOS),
          consultar<Conteo>(POSTULACIONES),
          consultar<CargoEstadistica>(CARGOS),
          consultar<Conteo>(DOCUMENTOS),
        ]);

      return { resumen, porMes, embudo, porFamilia, porResponsable, resultados, postulaciones, cargos, documentos };
    },
  };
}
