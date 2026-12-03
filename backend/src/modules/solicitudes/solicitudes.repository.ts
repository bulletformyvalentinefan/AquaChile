// Acceso a datos de solicitudes (SQL). El servicio solo conoce la interfaz.
import type { Consultar } from '../../db.js';
import type { CambiosPersistidos, FiltrosSolicitud, NuevaSolicitud, Solicitud } from './solicitudes.model.js';

export interface RecordatorioEntrevista {
  id: string;
  candidatoId: string;
  nombre: string;
  correo: string;
  cargo: string;
  fecha: string;
  hora: string;
  enlace: string | null;
}

export interface RepoSolicitudes {
  listar(filtros: FiltrosSolicitud): Promise<Solicitud[]>;
  esDeJefatura(id: string, jefaturaId: string): Promise<boolean>;
  obtener(id: string): Promise<Solicitud | null>;
  obtenerPorMeetingId(teamsMeetingId: string): Promise<Solicitud | null>;
  obtenerUltimaPorCandidato(candidatoId: string): Promise<Solicitud | null>;
  listarRecordatorios(): Promise<RecordatorioEntrevista[]>;
  crear(datos: NuevaSolicitud): Promise<Solicitud>;
  actualizar(id: string, cambios: CambiosPersistidos, actual: Pick<Solicitud, 'estado' | 'responsableId'>): Promise<Solicitud | null>;
  marcarSync(id: string, cambios: { sharepointFolderId?: string; sharepointFolderUrl?: string; sharepointFolderPath?: string }): Promise<void>;
  marcarReunion(id: string, datos: {
    fechaEntrevista: string;
    horaEntrevista: string;
    teamsMeetingId: string | null;
    joinWebUrl: string | null;
  }): Promise<void>;
  marcarEntrevista(id: string, datos: {
    fechaEntrevista: string;
    horaEntrevista: string;
    calendarioTipo: 'google' | 'local';
    calendarEventUrl: string | null;
    googleEventId: string | null;
  }): Promise<void>;
  cancelarEntrevista(id: string): Promise<void>;
  reagendar(id: string, fecha: string, hora: string): Promise<void>;
  marcarReunionRealizada(id: string, datos: { inicio: string | null; fin: string | null }): Promise<Solicitud | null>;
  marcarConfirmacion(id: string, confirmacion: Solicitud['confirmacion'], anterior: Solicitud['confirmacion']): Promise<boolean>;
  marcarRecordatorioEnviado(id: string): Promise<void>;
  marcarTranscripcion(id: string, datos: { status: string; url: string | null; texto?: string | null }): Promise<void>;
  marcarInformeIa(id: string, estado: 'pendiente' | 'procesando' | 'listo' | 'error'): Promise<void>;
  cerrar(id: string, datos: { resultado: Solicitud['resultadoProceso']; motivo: string }, actorId: string): Promise<Solicitud | null>;
}

const SELECT = `
  select s.id, s.candidato_id as "candidatoId", c.nombre as "candidatoNombre",
         s.cargo, s.familia, to_char(s.fecha_solicitud, 'YYYY-MM-DD') as "fechaSolicitud",
         s.estado, s.etapa_planner as "etapaPlanner",
         to_char(s.fecha_entrevista, 'YYYY-MM-DD') as "fechaEntrevista",
         to_char(s.hora_entrevista, 'HH24:MI') as "horaEntrevista",
         s.reunion_inicio_en as "reunionInicioEn",
         s.reunion_fin_en as "reunionFinEn",
         s.teams_meeting_id as "teamsMeetingId",
         s.join_web_url as "joinWebUrl",
         s.calendario_tipo as "calendarioTipo",
         s.calendar_event_url as "calendarEventUrl",
         s.google_event_id as "googleEventId",
         s.organizador_google_event_url as "organizadorGoogleEventUrl",
         s.organizador_google_event_id as "organizadorGoogleEventId",
         s.ics_sequence as "icsSequence",
         s.recordatorio_enviado as "recordatorioEnviado",
         s.confirmacion,
         s.transcript_status as "transcriptStatus",
         s.transcript_text as "transcriptText",
         s.transcript_url as "transcriptUrl",
         s.responsable_id as "responsableId", u.nombre as "responsableNombre",
         s.observaciones, s.creado_en as "creadoEn", s.actualizado_en as "actualizadoEn",
         s.sharepoint_folder_id as "sharepointFolderId",
         s.sharepoint_folder_url as "sharepointFolderUrl",
         s.sharepoint_folder_path as "sharepointFolderPath",
         s.planner_task_id as "plannerTaskId",
         s.planner_etag as "plannerEtag",
         s.informe_ia_estado as "informeIaEstado",
         s.informe_ia_en as "informeIaEn",
         s.resultado_proceso as "resultadoProceso",
         s.motivo_cierre as "motivoCierre",
         s.cerrada_en as "cerradaEn",
         s.cerrada_por as "cerradaPor",
         s.etapa_desde as "etapaDesde",
         s.sync_estado as "syncEstado",
         s.last_sync_at as "lastSyncAt",
         ev.resultado as "categoria"
    from solicitudes s
    join candidatos c on c.id = s.candidato_id
    left join usuarios u on u.id = s.responsable_id
    left join lateral (
      select resultado
        from evaluaciones
       where solicitud_id = s.id and estado = 'Completada'
       order by actualizado_en desc
       limit 1
    ) ev on true`;

// Campo del modelo → columna en la tabla (solo los editables).
const COLUMNAS: Record<string, string> = {
  cargo: 'cargo',
  familia: 'familia',
  responsableId: 'responsable_id',
  observaciones: 'observaciones',
  estado: 'estado',
  etapaPlanner: 'etapa_planner',
  fechaEntrevista: 'fecha_entrevista',
  horaEntrevista: 'hora_entrevista',
  calendarioTipo: 'calendario_tipo',
  calendarEventUrl: 'calendar_event_url',
  googleEventId: 'google_event_id',
  organizadorGoogleEventUrl: 'organizador_google_event_url',
  organizadorGoogleEventId: 'organizador_google_event_id',
};

export function crearRepoSolicitudes(consultar: Consultar): RepoSolicitudes {
  const repo: RepoSolicitudes = {
    async listar(f) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const condiciones: string[] = [];
      if (f.q) {
        const q = p(`%${f.q}%`);
        const texto = p(f.q);
        condiciones.push(
          `(extensions.unaccent(c.nombre) ilike extensions.unaccent(${q})`
          + ` or extensions.unaccent(s.cargo) ilike extensions.unaccent(${q})`
          + ` or extensions.similarity(extensions.unaccent(c.nombre), extensions.unaccent(${texto})) > 0.4`
          + ` or extensions.similarity(extensions.unaccent(s.cargo), extensions.unaccent(${texto})) > 0.4)`,
        );
      }
      if (f.estado) condiciones.push(`s.estado = ${p(f.estado)}`);
      if (f.etapa) condiciones.push(`s.etapa_planner = ${p(f.etapa)}`);
      if (f.familia) condiciones.push(`s.familia = ${p(f.familia)}`);
      if (f.responsableId) condiciones.push(`s.responsable_id = ${p(f.responsableId)}`);
      if (f.sinResponsable === 'true') condiciones.push('s.responsable_id is null');
      if (f.sinResponsable === 'false') condiciones.push('s.responsable_id is not null');
      if (f.estancadas === 'true') {
        condiciones.push(`s.estado <> 'Finalizada' and s.actualizado_en < now() - interval '7 days'`);
      }
      // La entrevista se agenda en fecha chilena; current_date de Postgres está en UTC.
      const hoyChile = `(now() at time zone 'America/Santiago')::date`;
      if (f.entrevista === 'hoy') condiciones.push(`s.fecha_entrevista = ${hoyChile}`);
      if (f.entrevista === 'proximos7') {
        condiciones.push(`s.fecha_entrevista between ${hoyChile} and ${hoyChile} + 7`);
      }
      if (f.confirmacion) condiciones.push(`s.confirmacion = ${p(f.confirmacion)}`);
      if (f.evaluacionPendiente === 'true') {
        condiciones.push(`s.estado = 'En proceso' and not exists (
          select 1 from evaluaciones e where e.solicitud_id = s.id and e.estado = 'Completada'
        )`);
      }
      if (f.jefaturaId) {
        // shortcut: hasta que todas las postulaciones tengan solicitud_id,
        // jefatura se acota por los cargos de sus requisiciones.
        condiciones.push(`exists (
          select 1 from requisiciones r
          where r.solicitante_id = ${p(f.jefaturaId)}
            and lower(trim(r.cargo)) = lower(trim(s.cargo))
        )`);
      }
      if (f.desde) condiciones.push(`s.fecha_solicitud >= ${p(f.desde)}`);
      if (f.hasta) condiciones.push(`s.fecha_solicitud <= ${p(f.hasta)}`);
      const where = condiciones.length ? ` where ${condiciones.join(' and ')}` : '';
      const limit = p(f.limit ?? 200);
      const offset = p(f.offset ?? 0);
      return consultar<Solicitud>(`${SELECT}${where} order by s.fecha_solicitud desc, s.creado_en desc, s.id desc limit ${limit} offset ${offset}`, params);
    },

    async obtener(id) {
      const [fila] = await consultar<Solicitud>(`${SELECT} where s.id = $1`, [id]);
      return fila ?? null;
    },

    async esDeJefatura(id, jefaturaId) {
      const [fila] = await consultar<{ existe: boolean }>(
        `select exists (
           select 1 from solicitudes s
           join requisiciones r on r.solicitante_id = $2
            and lower(trim(r.cargo)) = lower(trim(s.cargo))
           where s.id = $1
         ) as existe`,
        [id, jefaturaId],
      );
      return Boolean(fila?.existe);
    },

    async obtenerPorMeetingId(teamsMeetingId) {
      const [fila] = await consultar<Solicitud>(
        `${SELECT} where s.teams_meeting_id = $1 limit 1`,
        [teamsMeetingId],
      );
      return fila ?? null;
    },

    async obtenerUltimaPorCandidato(candidatoId) {
      const [fila] = await consultar<Solicitud>(
        `${SELECT} where s.candidato_id = $1 order by s.fecha_solicitud desc, s.creado_en desc limit 1`,
        [candidatoId],
      );
      return fila ?? null;
    },

    async crear(d) {
      const [{ id }] = await consultar<{ id: string }>(
        `insert into solicitudes (candidato_id, cargo, familia, fecha_solicitud, responsable_id, observaciones)
         values ($1, $2, $3, coalesce($4::date, current_date), $5, $6) returning id`,
        [d.candidatoId, d.cargo, d.familia, d.fechaSolicitud ?? null, d.responsableId ?? null, d.observaciones],
      );
      return (await repo.obtener(id))!;
    },

    async actualizar(id, cambios, actual) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const sets = Object.entries(cambios)
        .filter(([campo, valor]) => valor !== undefined && COLUMNAS[campo])
        .map(([campo, valor]) => `${COLUMNAS[campo]} = ${p(valor)}`);
      if (cambios.etapaPlanner !== undefined) {
        sets.push('etapa_desde = now()');
      }
      // PostgreSQL reevalua la condicion tras esperar una escritura concurrente.
      const where = `id = ${p(id)} and estado = ${p(actual.estado)} and responsable_id is not distinct from ${p(actual.responsableId)}::uuid`;
      const filas = await consultar<{ id: string }>(
        `update solicitudes set ${[...sets, 'actualizado_en = now()'].join(', ')} where ${where} returning id`,
        params,
      );
      return filas.length ? repo.obtener(id) : null;
    },

    async marcarSync(id, cambios) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const sets: string[] = [];
      if (cambios.sharepointFolderId !== undefined) sets.push(`sharepoint_folder_id = ${p(cambios.sharepointFolderId)}`);
      if (cambios.sharepointFolderUrl !== undefined) sets.push(`sharepoint_folder_url = ${p(cambios.sharepointFolderUrl)}`);
      if (cambios.sharepointFolderPath !== undefined) sets.push(`sharepoint_folder_path = ${p(cambios.sharepointFolderPath)}`);
      if (sets.length === 0) return;
      await consultar(
        `update solicitudes set ${sets.join(', ')}, last_sync_at = now() where id = ${p(id)}`,
        params,
      );
    },

    async marcarReunion(id, datos) {
      await consultar(
        `update public.solicitudes
            set etapa_planner = 'Entrevista Agendada',
                estado = 'En proceso',
                fecha_entrevista = $2,
                hora_entrevista = $3,
                teams_meeting_id = $4,
                join_web_url = $5,
                calendario_tipo = 'teams',
                calendar_event_url = null,
                google_event_id = null,
                organizador_google_event_url = null,
                organizador_google_event_id = null,
                transcript_status = 'pendiente',
                ics_sequence = ics_sequence + 1,
                recordatorio_enviado = false,
                actualizado_en = now()
          where id = $1 and estado <> 'Finalizada'`,
        [id, datos.fechaEntrevista, datos.horaEntrevista, datos.teamsMeetingId, datos.joinWebUrl],
      );
    },

    async marcarEntrevista(id, datos) {
      await consultar(
        `update public.solicitudes
            set etapa_planner = 'Entrevista Agendada',
                estado = 'En proceso',
                fecha_entrevista = $2,
                hora_entrevista = $3,
                calendario_tipo = $4,
                calendar_event_url = $5,
                google_event_id = $6,
                ics_sequence = ics_sequence + 1,
                recordatorio_enviado = false,
                actualizado_en = now()
          where id = $1 and estado <> 'Finalizada'`,
        [id, datos.fechaEntrevista, datos.horaEntrevista, datos.calendarioTipo, datos.calendarEventUrl, datos.googleEventId],
      );
    },

    async cancelarEntrevista(id) {
      await consultar(
        `update public.solicitudes
            set fecha_entrevista = null,
                hora_entrevista = null,
                teams_meeting_id = null,
                join_web_url = null,
                calendar_event_url = null,
                google_event_id = null,
                ics_sequence = ics_sequence + 1,
                recordatorio_enviado = false,
                actualizado_en = now()
          where id = $1`,
        [id],
      );
    },

    async reagendar(id, fecha, hora) {
      await consultar(
        `update public.solicitudes
            set fecha_entrevista = $2,
                hora_entrevista = $3,
                ics_sequence = ics_sequence + 1,
                recordatorio_enviado = false,
                actualizado_en = now()
          where id = $1`,
        [id, fecha, hora],
      );
    },

    async marcarReunionRealizada(id, datos) {
      const filas = await consultar<{ id: string }>(
        `update public.solicitudes
            set etapa_planner = 'Entrevista Realizada',
                estado = case when estado = 'Finalizada' then estado else 'En proceso' end,
                reunion_inicio_en = coalesce($2, reunion_inicio_en),
                reunion_fin_en = coalesce($3, reunion_fin_en),
                actualizado_en = now()
          where id = $1
            and etapa_planner in ('Entrevista Agendada', 'Entrevista Realizada')
          returning id`,
        [id, datos.inicio, datos.fin],
      );
      return filas.length ? repo.obtener(id) : null;
    },

    async marcarConfirmacion(id, confirmacion, anterior) {
      const filas = await consultar<{ id: string }>(
        `update public.solicitudes
            set confirmacion = $2, actualizado_en = now()
          where id = $1 and confirmacion = $3
          returning id`,
        [id, confirmacion, anterior],
      );
      return filas.length > 0;
    },

    async marcarRecordatorioEnviado(id) {
      await consultar(
        `update public.solicitudes set recordatorio_enviado = true where id = $1`,
        [id],
      );
    },

    async listarRecordatorios() {
      return consultar<RecordatorioEntrevista>(
        `select s.id, s.candidato_id as "candidatoId", c.nombre, c.correo, s.cargo,
                to_char(s.fecha_entrevista, 'YYYY-MM-DD') as fecha,
                to_char(s.hora_entrevista, 'HH24:MI') as hora,
                coalesce(s.join_web_url, s.calendar_event_url) as enlace
           from public.solicitudes s
           join public.candidatos c on c.id = s.candidato_id
          where s.fecha_entrevista = ((now() at time zone 'America/Santiago')::date + 1)
            and s.recordatorio_enviado = false
            and c.correo <> ''
          order by s.hora_entrevista`,
      );
    },

    async marcarTranscripcion(id, datos) {
      await consultar(
        `update public.solicitudes
            set transcript_status = $2, transcript_url = $3, transcript_text = coalesce($4, transcript_text), actualizado_en = now()
          where id = $1`,
        [id, datos.status, datos.url, datos.texto ?? null],
      );
    },

    async marcarInformeIa(id, estado) {
      await consultar(
        `update public.solicitudes
            set informe_ia_estado = $2, informe_ia_en = case when $2 = 'listo' then now() else informe_ia_en end,
                actualizado_en = now()
          where id = $1`,
        [id, estado],
      );
    },

    async cerrar(id, datos, actorId) {
      const filas = await consultar<{ id: string }>(
        `update public.solicitudes
            set estado = 'Finalizada', etapa_planner = 'Informe enviado',
                resultado_proceso = $2, motivo_cierre = $3,
                cerrada_en = now(), cerrada_por = $4,
                etapa_desde = case when etapa_planner <> 'Informe enviado' then now() else etapa_desde end,
                actualizado_en = now()
          where id = $1 and (estado <> 'Finalizada' or resultado_proceso is null) returning id`,
        [id, datos.resultado, datos.motivo, actorId],
      );
      return filas.length ? repo.obtener(id) : null;
    },
  };
  return repo;
}
