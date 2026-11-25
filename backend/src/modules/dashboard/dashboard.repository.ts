// Indicadores del panel calculados según el alcance del rol.
import type { Consultar } from '../../db.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type {
  IndicadoresEvaluador,
  IndicadoresGlobales,
  PanelDashboard,
  RequisicionResumen,
} from './dashboard.model.js';

export interface RepoDashboard {
  obtener(usuario: Usuario): Promise<PanelDashboard>;
}

const GLOBAL = `
  select
    (select count(*) from candidatos)::int as "totalCandidatos",
    (select count(*) from solicitudes where estado = 'Pendiente')::int as "pendientes",
    (select count(*) from solicitudes where estado = 'En proceso')::int as "enProceso",
    (select count(*) from evaluaciones where estado = 'Completada')::int as "finalizadas",
    (select count(*) from postulaciones where estado = 'Pendiente')::int as "postulacionesPendientes",
    (select count(*) from solicitudes where responsable_id is null)::int as "sinResponsable",
    (select count(*) from solicitudes
      where estado <> 'Finalizada' and actualizado_en < now() - interval '7 days')::int as "estancadas",
    (select count(*) from solicitudes where resultado_proceso = 'Contratado')::int as "contratados",
    (select count(*) from solicitudes where resultado_proceso = 'Rechazado')::int as "rechazados",
    (select count(*) from solicitudes where resultado_proceso = 'Desistió')::int as "desistidos",
    (select count(*) from solicitudes where estado = 'Finalizada' and resultado_proceso is null)::int as "sinResultado",
    (select coalesce(round(avg(extract(epoch from (cerrada_en - creado_en)) / 86400)::numeric, 1), 0)
       from solicitudes where cerrada_en is not null)::float as "tiempoPromedioCierreDias",
    (select coalesce(round(avg(extract(epoch from (cerrada_en - creado_en)) / 86400)::numeric, 1), 0)
       from solicitudes where resultado_proceso = 'Contratado')::float as "tiempoPromedioContratacionDias",
    (select coalesce(round(avg(extract(epoch from (now() - etapa_desde)) / 86400)::numeric, 1), 0)
       from solicitudes where estado <> 'Finalizada')::float as "tiempoPromedioEtapaDias",
    (select count(*) from postulaciones where filtro_estado = 'no_cumple')::int as "postulacionesNoCumplenFiltro"`;

const ASIGNADO = `
  select
    (select count(*) from solicitudes s where s.responsable_id = $1)::int as "asignadas",
    (select count(*) from solicitudes s where s.responsable_id = $1 and s.estado = 'En proceso')::int as "enProceso",
    (select count(*) from solicitudes s
      where s.responsable_id = $1
        and s.fecha_entrevista between current_date and current_date + 7)::int as "entrevistasSemana",
    (select count(*) from evaluaciones e
       join solicitudes s on s.id = e.solicitud_id
      where s.responsable_id = $1 and e.estado = 'Completada')::int as "evaluacionesCompletadas"`;

const REQUISICIONES = `
  select
    count(*)::int as total,
    (count(*) filter (where estado in ('borrador', 'pendiente')))::int as "enRevision",
    (count(*) filter (where estado = 'publicada'))::int as "publicadas",
    (count(*) filter (where estado = 'cerrada'))::int as "cerradas"
  from requisiciones where solicitante_id = $1`;

const MIS_REQUISICIONES = `
  select id, codigo, titulo, cargo, estado, creado_en as "creadoEn"
    from requisiciones
   where solicitante_id = $1
   order by creado_en desc, id desc
   limit 5`;

export function crearRepoDashboard(consultar: Consultar): RepoDashboard {
  return {
    async obtener(usuario) {
      if (usuario.rol === 'evaluador') {
        const [indicadores] = await consultar<IndicadoresEvaluador>(ASIGNADO, [usuario.id]);
        return { alcance: 'asignado', indicadores };
      }

      const [global] = await consultar<IndicadoresGlobales>(GLOBAL);

      if (usuario.rol === 'jefatura') {
        const [conteo] = await consultar<Omit<PanelDashboardJefaturaRequisiciones, 'items'>>(REQUISICIONES, [usuario.id]);
        const items = await consultar<RequisicionResumen>(MIS_REQUISICIONES, [usuario.id]);
        return {
          alcance: 'jefatura',
          indicadores: {
            totalCandidatos: global.totalCandidatos,
            pendientes: global.pendientes,
            enProceso: global.enProceso,
            finalizadas: global.finalizadas,
            contratados: global.contratados,
            rechazados: global.rechazados,
            desistidos: global.desistidos,
            sinResultado: global.sinResultado,
            tiempoPromedioCierreDias: global.tiempoPromedioCierreDias,
            tiempoPromedioContratacionDias: global.tiempoPromedioContratacionDias,
            tiempoPromedioEtapaDias: global.tiempoPromedioEtapaDias,
            postulacionesNoCumplenFiltro: global.postulacionesNoCumplenFiltro,
          },
          requisiciones: { ...conteo, items },
        };
      }

      return { alcance: 'global', indicadores: global };
    },
  };
}

type PanelDashboardJefaturaRequisiciones = Extract<PanelDashboard, { alcance: 'jefatura' }>['requisiciones'];
