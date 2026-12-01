// Indicadores del panel calculados según el alcance del rol.
import type { Consultar } from '../../db.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type {
  CargoNovedad,
  EntrevistaAgenda,
  IndicadoresEvaluador,
  IndicadoresOperacion,
  PanelDashboard,
  RequisicionResumen,
} from './dashboard.model.js';

export interface RepoDashboard {
  obtener(usuario: Usuario): Promise<PanelDashboard>;
}

const OPERACION = `
  select
    (select count(*) from postulaciones
      where estado = 'Pendiente' and creado_en >= (now() at time zone 'America/Santiago')::date)::int as "nuevasPostulaciones",
    (select count(*) from solicitudes
      where estado <> 'Finalizada' and responsable_id is null)::int as "sinResponsable",
    (select count(*) from solicitudes
      where estado <> 'Finalizada' and fecha_entrevista = (now() at time zone 'America/Santiago')::date)::int as "entrevistasHoy",
    (select count(*) from solicitudes
      where estado <> 'Finalizada' and actualizado_en < now() - interval '7 days')::int as "estancadas"`;

const ASIGNADO = `
  select
    (select count(*) from solicitudes s
      where s.responsable_id = $1 and s.estado = 'En proceso'
        and not exists (
          select 1 from evaluaciones e
           where e.solicitud_id = s.id and e.estado = 'Completada'
        ))::int as "evaluacionesPendientes",
    (select count(*) from solicitudes s
      where s.responsable_id = $1 and s.estado <> 'Finalizada'
        and s.fecha_entrevista = (now() at time zone 'America/Santiago')::date)::int as "entrevistasHoy",
    (select count(*) from solicitudes s
      where s.responsable_id = $1 and s.estado <> 'Finalizada'
        and s.fecha_entrevista between (now() at time zone 'America/Santiago')::date and (now() at time zone 'America/Santiago')::date + 7
        and s.confirmacion = 'pendiente')::int as "confirmacionesPendientes",
    (select count(*) from solicitudes s
      where s.responsable_id = $1 and s.estado <> 'Finalizada'
        and s.actualizado_en < now() - interval '7 days')::int as "estancadas"`;

const AGENDA = `
  select s.id, c.nombre as "candidatoNombre", s.cargo,
         to_char(s.fecha_entrevista, 'YYYY-MM-DD') as fecha,
         coalesce(to_char(s.hora_entrevista, 'HH24:MI'), '') as hora,
         s.confirmacion
    from solicitudes s
    join candidatos c on c.id = s.candidato_id
   where s.responsable_id = $1
     and s.estado <> 'Finalizada'
     and s.fecha_entrevista >= (now() at time zone 'America/Santiago')::date
   order by s.fecha_entrevista, s.hora_entrevista nulls last, s.id
   limit 5`;

const REQUISICIONES = `
  select
    count(*)::int as total,
    (count(*) filter (where estado in ('borrador', 'pendiente')))::int as "enRevision",
    (count(*) filter (where estado = 'publicada'))::int as "publicadas",
    (count(*) filter (where estado = 'cerrada'))::int as "cerradas"
  from requisiciones where solicitante_id = $1`;

const MIS_REQUISICIONES = `
  select r.id, r.codigo, r.titulo, r.cargo, r.estado, r.creado_en as "creadoEn",
         (select count(*) from postulaciones p
           where p.requisicion_id = r.id
             and p.estado = 'Pendiente'
             and p.creado_en >= (now() at time zone 'America/Santiago')::date)::int as "postulacionesNuevas"
    from requisiciones r
   where r.solicitante_id = $1
   order by r.creado_en desc, r.id desc
   limit 5`;

const POSTULACIONES_JEFATURA = `
  select count(*)::int as "postulacionesNuevas"
    from postulaciones p
    join requisiciones r on r.id = p.requisicion_id
   where r.solicitante_id = $1
     and p.estado = 'Pendiente'
     and p.creado_en >= (now() at time zone 'America/Santiago')::date`;

const CARGOS_JEFATURA = `
  select p.cargo, count(*)::int as total
    from postulaciones p
    join requisiciones r on r.id = p.requisicion_id
   where r.solicitante_id = $1
     and p.estado = 'Pendiente'
     and p.creado_en >= (now() at time zone 'America/Santiago')::date
   group by p.cargo
   order by total desc, p.cargo
   limit 3`;

export function crearRepoDashboard(consultar: Consultar): RepoDashboard {
  return {
    async obtener(usuario) {
      if (usuario.rol === 'evaluador') {
        const [indicadores] = await consultar<Omit<IndicadoresEvaluador, 'agenda'>>(ASIGNADO, [usuario.id]);
        const agenda = await consultar<EntrevistaAgenda>(AGENDA, [usuario.id]);
        return { alcance: 'asignado', indicadores: { ...indicadores, agenda } };
      }

      if (usuario.rol === 'jefatura') {
        const [conteo] = await consultar<Omit<PanelDashboardJefaturaRequisiciones, 'items'>>(REQUISICIONES, [usuario.id]);
        const items = await consultar<RequisicionResumen>(MIS_REQUISICIONES, [usuario.id]);
        const [postulaciones] = await consultar<{ postulacionesNuevas: number }>(POSTULACIONES_JEFATURA, [usuario.id]);
        const cargosNuevos = await consultar<CargoNovedad>(CARGOS_JEFATURA, [usuario.id]);
        return {
          alcance: 'jefatura',
          indicadores: {
            requisicionesEnRevision: conteo.enRevision,
            publicadas: conteo.publicadas,
            postulacionesNuevas: postulaciones.postulacionesNuevas,
            cargosNuevos,
          },
          requisiciones: { ...conteo, items },
        };
      }

      const [operacion] = await consultar<IndicadoresOperacion>(OPERACION);
      return { alcance: 'global', indicadores: operacion };
    },
  };
}

type PanelDashboardJefaturaRequisiciones = Extract<PanelDashboard, { alcance: 'jefatura' }>['requisiciones'];
