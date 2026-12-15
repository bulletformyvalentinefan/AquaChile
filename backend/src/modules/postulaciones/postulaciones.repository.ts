// Acceso a datos de postulaciones públicas. El servicio solo conoce la interfaz.
import type { Consultar } from '../../db.js';
import type { EstadoPostulacion, FiltrosPostulacion, NuevaPostulacion, Postulacion } from './postulaciones.model.js';

export interface RepoPostulaciones {
  crear(datos: NuevaPostulacion): Promise<Postulacion>;
  listar(estado?: EstadoPostulacion, paginacion?: Pick<FiltrosPostulacion, 'limit' | 'offset'>): Promise<Postulacion[]>;
  obtener(id: string): Promise<Postulacion | null>;
  actualizar(id: string, cambios: { estado: EstadoPostulacion }): Promise<Postulacion | null>;
  /** Llama al procedimiento pkg_reclutamiento.aceptar_postulaciones_pendientes. */
  aceptarLote(familia?: string): Promise<ResultadoLote>;
}

export interface ResultadoLote {
  aceptadas: number;
  omitidas: number;
}

const SELECT = `
  select id, nombre, correo, telefono, cargo, familia, mensaje,
         cv_url as "cvUrl", estado, consentimiento_en as "consentimientoEn",
         creado_en as "creadoEn", actualizado_en as "actualizadoEn"
    from postulaciones`;

export function crearRepoPostulaciones(consultar: Consultar): RepoPostulaciones {
  const repo: RepoPostulaciones = {
    async crear(d) {
      const [{ id }] = await consultar<{ id: string }>(
        `insert into postulaciones (nombre, correo, telefono, cargo, familia, mensaje, cv_url)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [d.nombre, d.correo, d.telefono, d.cargo, d.familia, d.mensaje, d.cvUrl || null],
      );
      return (await repo.obtener(id))!;
    },

    async listar(estado, filtros = {}) {
      const where = estado ? ' where estado = $1' : '';
      const params: unknown[] = estado ? [estado] : [];
      const limit = `$${params.push(filtros.limit ?? 200)}`;
      const offset = `$${params.push(filtros.offset ?? 0)}`;
      return consultar<Postulacion>(`${SELECT}${where} order by creado_en asc, id asc limit ${limit} offset ${offset}`, params);
    },

    async obtener(id) {
      const [fila] = await consultar<Postulacion>(`${SELECT} where id = $1`, [id]);
      return fila ?? null;
    },

    async actualizar(id, cambios) {
      const filas = await consultar<{ id: string }>(
        'update postulaciones set estado = $1, actualizado_en = now() where id = $2 returning id',
        [cambios.estado, id],
      );
      return filas.length ? repo.obtener(id) : null;
    },

    async aceptarLote(familia) {
      // CALL con parámetros INOUT devuelve una fila con los valores de salida.
      const [f] = await consultar<{ p_aceptadas: number; p_omitidas: number }>(
        'call pkg_reclutamiento.aceptar_postulaciones_pendientes($1::text, 0, 0)',
        [familia ?? null],
      );
      return { aceptadas: f.p_aceptadas, omitidas: f.p_omitidas };
    },
  };
  return repo;
}
