// Acceso a datos de postulaciones públicas. El servicio solo conoce la interfaz.
import type { Consultar } from '../../db.js';
import type { CvPublico } from '../documentos/documentos.model.js';
import type { EstadoPostulacion, FiltrosPostulacion, NuevaPostulacion, Postulacion } from './postulaciones.model.js';

export interface RepoPostulaciones {
  crear(datos: NuevaPostulacion, cv?: CvPublico): Promise<Postulacion>;
  listar(estado?: EstadoPostulacion, filtros?: Partial<FiltrosPostulacion>): Promise<Postulacion[]>;
  contar(estado?: EstadoPostulacion): Promise<number>;
  obtener(id: string): Promise<Postulacion | null>;
  obtenerCv(id: string): Promise<CvPublico | null>;
  existe(correo: string, requisicionId?: string | null, cargo?: string): Promise<boolean>;
  actualizar(id: string, cambios: { estado: EstadoPostulacion; motivoRechazo?: string | null }): Promise<Postulacion | null>;
  rechazarPorSolicitud(solicitudId: string, motivo: string): Promise<void>;
  vincularSolicitud(id: string, solicitudId: string): Promise<Postulacion | null>;
  eliminar(id: string): Promise<boolean>;
}

const cargoNormalizado = (columna: string) =>
  `regexp_replace(lower(translate(trim(${columna}), 'áéíóúüÁÉÍÓÚÜñÑ', 'aeiouuAEIOUUnn')), '\\s+', ' ', 'g')`;

const SELECT = `
  select p.id, p.nombre, p.correo, p.telefono, p.cargo, p.familia,
         p.requisicion_id as "requisicionId", r.titulo as "requisicionTitulo",
         p.fuente, p.campana, p.respuestas_filtro as "respuestasFiltro",
         p.filtro_estado as "filtroEstado",
         p.consentimiento_version as "consentimientoVersion",
         p.motivo_rechazo as "motivoRechazo", p.mensaje,
         p.cv_url as "cvUrl", p.cv_nombre as "cvNombre",
         p.cv_texto as "cvTexto",
         case when p.estado = 'Aceptada' then resp.responsable_nombre else null end as "responsableNombre",
         resp.candidato_id as "candidatoId",
         p.solicitud_id as "solicitudId",
         (p.estado = 'Pendiente' and (
           exists (
             select 1 from public.postulaciones d
              where d.id <> p.id and d.estado = 'Pendiente'
                and lower(d.correo) = lower(p.correo)
                and ${cargoNormalizado('d.cargo')} = ${cargoNormalizado('p.cargo')}
           )
           or exists (
             select 1 from public.candidatos c
               join public.solicitudes s on s.candidato_id = c.id
              where lower(c.correo) = lower(p.correo)
                and s.estado in ('Pendiente', 'En proceso')
                and ${cargoNormalizado('s.cargo')} = ${cargoNormalizado('p.cargo')}
           )
         )) as "posibleDuplicado",
         p.estado, p.consentimiento_en as "consentimientoEn",
         p.creado_en as "creadoEn", p.actualizado_en as "actualizadoEn"
    from postulaciones p
    left join requisiciones r on r.id = p.requisicion_id
    left join lateral (
      select u.nombre as responsable_nombre, c.id as candidato_id
        from public.solicitudes s
        join public.candidatos c on c.id = s.candidato_id
        left join public.usuarios u on u.id = s.responsable_id
       where lower(c.correo) = lower(p.correo)
       order by s.creado_en desc
       limit 1
    ) resp on true`;

export function crearRepoPostulaciones(consultar: Consultar): RepoPostulaciones {
  const repo: RepoPostulaciones = {
    async crear(d, cv) {
      const [{ id }] = await consultar<{ id: string }>(
        `insert into postulaciones
           (nombre, correo, telefono, cargo, familia, requisicion_id, fuente, campana,
            respuestas_filtro, filtro_estado, consentimiento_version, mensaje,
            cv_url, cv_nombre, cv_mime, cv_bytes, cv_item_id, cv_texto)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) returning id`,
        [
          d.nombre, d.correo, d.telefono, d.cargo, d.familia, d.requisicionId ?? null,
          d.fuente, d.campana, JSON.stringify(d.respuestasFiltro ?? {}), d.filtroEstado ?? 'pendiente',
          d.consentimientoVersion, d.mensaje,
          cv?.url ?? null, cv?.nombre ?? null, cv?.mime ?? null, cv?.bytes ?? null, cv?.itemId ?? null,
          cv?.textoExtraido ?? null,
        ],
      );
      return (await repo.obtener(id))!;
    },

    async listar(estado, filtros = {}) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const where: string[] = [];

      if (estado) where.push(`p.estado = ${p(estado)}`);
      if (filtros.q) {
        const q = p(`%${filtros.q}%`);
        const texto = p(filtros.q);
        where.push(
          `(extensions.unaccent(p.nombre) ilike extensions.unaccent(${q})`
          + ` or extensions.unaccent(p.correo) ilike extensions.unaccent(${q})`
          + ` or extensions.similarity(extensions.unaccent(p.nombre), extensions.unaccent(${texto})) > 0.4`
          + ` or extensions.similarity(extensions.unaccent(p.correo), extensions.unaccent(${texto})) > 0.4)`,
        );
      }
      if (filtros.cargo) {
        where.push(`extensions.unaccent(p.cargo) ilike extensions.unaccent(${p(`%${filtros.cargo}%`)})`);
      }
      if (filtros.familia) where.push(`p.familia = ${p(filtros.familia)}`);
      if (filtros.requisicionId) where.push(`p.requisicion_id = ${p(filtros.requisicionId)}`);
      // "Hoy" y "esta semana" se calculan en horario de Chile, no en UTC.
      if (filtros.desde) where.push(`(p.creado_en at time zone 'America/Santiago')::date >= ${p(filtros.desde)}`);
      if (filtros.hasta) where.push(`(p.creado_en at time zone 'America/Santiago')::date <= ${p(filtros.hasta)}`);

      const keywords = filtros.keywords ?? [];
      if ((filtros.soloCoincidencias ?? true) && keywords.length > 0) {
        const condiciones = keywords.map((keyword) =>
          `extensions.unaccent(coalesce(p.cv_texto, '')) ilike extensions.unaccent(${p(`%${keyword}%`)})`);
        if (filtros.modo === 'excluir') where.push(`not (${condiciones.join(' or ')})`);
        else where.push(`(${condiciones.join(filtros.modo === 'alguna' ? ' or ' : ' and ')})`);
      }

      const filtro = where.length ? ` where ${where.join(' and ')}` : '';
      const limit = p(filtros.limit ?? 200);
      const offset = p(filtros.offset ?? 0);
      return consultar<Postulacion>(
        `${SELECT}${filtro} order by p.creado_en desc, p.id desc limit ${limit} offset ${offset}`,
        params,
      );
    },

    async obtener(id) {
      const [fila] = await consultar<Postulacion>(`${SELECT} where p.id = $1`, [id]);
      return fila ?? null;
    },

    async contar(estado) {
      const [fila] = await consultar<{ total: number }>(
        `select count(*)::int as total from postulaciones${estado ? ' where estado = $1' : ''}`,
        estado ? [estado] : [],
      );
      return fila.total;
    },

    async obtenerCv(id) {
      const [fila] = await consultar<CvPublico>(
        `select cv_nombre as nombre, cv_mime as mime, cv_bytes as bytes,
                cv_url as url, cv_item_id as "itemId", cv_texto as "textoExtraido"
           from postulaciones
          where id = $1 and cv_url is not null and cv_nombre is not null`,
        [id],
      );
      return fila ?? null;
    },

    async existe(correo, requisicionId, cargo) {
      const [fila] = await consultar<{ existe: boolean }>(
        requisicionId
          ? 'select exists(select 1 from public.postulaciones where lower(correo) = lower($1) and requisicion_id = $2) as existe'
          : `select exists(select 1 from public.postulaciones
                          where lower(correo) = lower($1)
                            and ${cargoNormalizado('cargo')} = ${cargoNormalizado('$2')}) as existe`,
        requisicionId ? [correo, requisicionId] : [correo, cargo ?? ''],
      );
      return fila.existe;
    },

    async actualizar(id, cambios) {
      const filas = await consultar<{ id: string }>(
        `update postulaciones
            set estado = $1, motivo_rechazo = $2, actualizado_en = now()
          where id = $3 and estado = 'Pendiente' returning id`,
        [cambios.estado, cambios.motivoRechazo ?? null, id],
      );
      return filas.length ? repo.obtener(id) : null;
    },

    async vincularSolicitud(id, solicitudId) {
      const filas = await consultar<{ id: string }>(
        `update postulaciones
            set estado = 'Aceptada', solicitud_id = $2, motivo_rechazo = null, actualizado_en = now()
          where id = $1 and estado = 'Pendiente' and solicitud_id is null returning id`,
        [id, solicitudId],
      );
      return filas.length ? repo.obtener(id) : null;
    },

    async rechazarPorSolicitud(solicitudId, motivo) {
      await consultar(
        `update public.postulaciones
            set estado = 'Rechazada', motivo_rechazo = $2, actualizado_en = now()
          where solicitud_id = $1 and estado <> 'Rechazada'`,
        [solicitudId, motivo],
      );
    },

    async eliminar(id) {
      const [fila] = await consultar<{ eliminado: boolean }>(
        'select public.eliminar_postulacion($1) as eliminado',
        [id],
      );
      return fila.eliminado;
    },
  };
  return repo;
}
