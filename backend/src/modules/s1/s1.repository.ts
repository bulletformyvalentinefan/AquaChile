// Persistencia de catálogos, perfiles y requisiciones.
import type { Consultar } from '../../db.js';
import type {
  Cargo,
  EstadoRequisicion,
  Familia,
  FiltrosRequisicion,
  NuevaRequisicion,
  NuevoPerfil,
  PerfilCargo,
  Planta,
  Requisicion,
} from './s1.model.js';

export interface RepoS1 {
  catalogos(): Promise<{ plantas: Planta[]; familias: Familia[]; cargos: Cargo[] }>;
  asegurarCargo(nombre: string, familia: string): Promise<Cargo>;
  listarPerfiles(cargoId?: string): Promise<PerfilCargo[]>;
  preguntasAprobadas(cargo: string, familia: string): Promise<string[]>;
  obtenerPerfil(id: string): Promise<PerfilCargo | null>;
  crearPerfil(datos: NuevoPerfil, cargoId: string): Promise<PerfilCargo>;
  actualizarPerfil(id: string, datos: NuevoPerfil): Promise<PerfilCargo | null>;
  aprobarPerfil(id: string, actorId: string): Promise<PerfilCargo | null>;
  listarRequisiciones(filtros: FiltrosRequisicion, soloPublicadas?: boolean, solicitanteId?: string): Promise<Requisicion[]>;
  obtenerRequisicion(id: string): Promise<Requisicion | null>;
  crearRequisicion(datos: NuevaRequisicion, cargoId: string, solicitanteId: string): Promise<Requisicion>;
  actualizarRequisicion(id: string, datos: NuevaRequisicion, cargoId: string): Promise<Requisicion | null>;
  cambiarEstado(id: string, estado: EstadoRequisicion, motivo?: string | null): Promise<Requisicion | null>;
  registrarAprobacion(id: string, actorId: string, decision: 'aprobada' | 'rechazada', comentario: string): Promise<void>;
}

const PERFIL_SELECT = `
  select p.id, p.cargo_id as "cargoId", c.nombre as "cargo", c.familia,
         p.version, p.estado, p.descripcion, p.competencias, p.tests, p.preguntas,
         p.aprobado_por as "aprobadoPor", p.aprobado_en as "aprobadoEn",
         p.creado_en as "creadoEn"
    from public.perfiles_cargo p
    join public.cargos c on c.id = p.cargo_id`;

const REQUISICION_SELECT = `
  select r.id, r.codigo, r.titulo, r.planta_id as "plantaId", pl.nombre as "plantaNombre",
         r.cargo_id as "cargoId", r.cargo, r.familia, r.headcount, r.prioridad,
         to_char(r.fecha_requerida, 'YYYY-MM-DD') as "fechaRequerida",
         r.estado, r.solicitante_id as "solicitanteId", us.nombre as "solicitanteNombre",
         r.analista_id as "analistaId", ua.nombre as "analistaNombre",
         r.descripcion, r.ubicacion, r.modalidad, r.funciones, r.requisitos, r.beneficios,
         r.sueldo_rango as "sueldoRango", r.fecha_publicacion as "fechaPublicacion",
         r.filtros, r.motivo_rechazo as "motivoRechazo",
         r.creado_en as "creadoEn", r.actualizado_en as "actualizadoEn"
    from public.requisiciones r
    left join public.plantas pl on pl.id = r.planta_id
    join public.usuarios us on us.id = r.solicitante_id
    left join public.usuarios ua on ua.id = r.analista_id`;

export function crearRepoS1(consultar: Consultar): RepoS1 {
  const repo: RepoS1 = {
    async catalogos() {
      const [plantas, familias, cargos] = await Promise.all([
        consultar<Planta>('select id, nombre from public.plantas where activo order by nombre'),
        consultar<Familia>('select id, nombre from public.familias_cargo where activo order by nombre'),
        consultar<Cargo>('select id, nombre, familia from public.cargos where activo order by nombre, familia'),
      ]);
      return { plantas, familias, cargos };
    },

    async asegurarCargo(nombre, familia) {
      const [existente] = await consultar<Cargo>(
        'select id, nombre, familia from public.cargos where nombre = $1 and familia = $2',
        [nombre, familia],
      );
      if (existente) return existente;
      const [creado] = await consultar<Cargo>(
        'insert into public.cargos (nombre, familia) values ($1, $2) returning id, nombre, familia',
        [nombre, familia],
      );
      return creado;
    },

    listarPerfiles: (cargoId) =>
      consultar<PerfilCargo>(
        `${PERFIL_SELECT}${cargoId ? ' where p.cargo_id = $1' : ''} order by p.creado_en desc, p.id desc`,
        cargoId ? [cargoId] : [],
      ),

    async preguntasAprobadas(cargo, familia) {
      const [fila] = await consultar<{ preguntas: string[] }>(
        `select p.preguntas
           from public.perfiles_cargo p
           join public.cargos c on c.id = p.cargo_id
          where c.nombre = $1 and c.familia = $2 and p.estado = 'aprobado'
          order by p.version desc limit 1`,
        [cargo, familia],
      );
      return fila?.preguntas ?? [];
    },

    async obtenerPerfil(id) {
      const [fila] = await consultar<PerfilCargo>(`${PERFIL_SELECT} where p.id = $1`, [id]);
      return fila ?? null;
    },

    async crearPerfil(datos, cargoId) {
      const [{ version }] = await consultar<{ version: number }>(
        'select coalesce(max(version), 0) + 1 as version from public.perfiles_cargo where cargo_id = $1',
        [cargoId],
      );
      const [fila] = await consultar<{ id: string }>(
        `insert into public.perfiles_cargo
           (cargo_id, version, descripcion, competencias, tests, preguntas)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [cargoId, version, datos.descripcion, JSON.stringify(datos.competencias), JSON.stringify(datos.tests), JSON.stringify(datos.preguntas)],
      );
      return (await repo.obtenerPerfil(fila.id))!;
    },

    async actualizarPerfil(id, datos) {
      const filas = await consultar<{ id: string }>(
        `update public.perfiles_cargo
            set descripcion = $2, competencias = $3, tests = $4, preguntas = $5
          where id = $1 and estado = 'borrador' returning id`,
        [id, datos.descripcion, JSON.stringify(datos.competencias), JSON.stringify(datos.tests), JSON.stringify(datos.preguntas)],
      );
      return filas.length ? repo.obtenerPerfil(id) : null;
    },

    async aprobarPerfil(id, actorId) {
      const filas = await consultar<{ id: string }>(
        `update public.perfiles_cargo
            set estado = 'aprobado', aprobado_por = $2, aprobado_en = now()
          where id = $1 and estado = 'borrador' returning id`,
        [id, actorId],
      );
      return filas.length ? repo.obtenerPerfil(id) : null;
    },

    async listarRequisiciones(f, soloPublicadas = false, solicitanteId) {
      const params: unknown[] = [];
      const p = (valor: unknown) => `$${params.push(valor)}`;
      const where: string[] = [];
      if (soloPublicadas) where.push(`r.estado = 'publicada'`);
      if (solicitanteId) where.push(`r.solicitante_id = ${p(solicitanteId)}`);
      if (f.estado) where.push(`r.estado = ${p(f.estado)}`);
      if (f.familia) where.push(`r.familia = ${p(f.familia)}`);
      if (f.q) {
        const q = p(`%${f.q}%`);
        where.push(`(extensions.unaccent(r.titulo) ilike extensions.unaccent(${q}) or extensions.unaccent(r.cargo) ilike extensions.unaccent(${q}))`);
      }
      const filtro = where.length ? ` where ${where.join(' and ')}` : '';
      const limit = p(f.limit ?? 200);
      const offset = p(f.offset ?? 0);
      return consultar<Requisicion>(
        `${REQUISICION_SELECT}${filtro} order by r.creado_en desc, r.id desc limit ${limit} offset ${offset}`,
        params,
      );
    },

    async obtenerRequisicion(id) {
      const [fila] = await consultar<Requisicion>(`${REQUISICION_SELECT} where r.id = $1`, [id]);
      return fila ?? null;
    },

    async crearRequisicion(datos, cargoId, solicitanteId) {
      const codigo = `REQ-${Date.now().toString(36).toUpperCase()}`;
      const [fila] = await consultar<{ id: string }>(
        `insert into public.requisiciones
           (codigo, titulo, planta_id, cargo_id, cargo, familia, headcount, prioridad, fecha_requerida,
            solicitante_id, analista_id, descripcion, ubicacion, modalidad, funciones, requisitos,
            beneficios, sueldo_rango, filtros)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
         returning id`,
        [
          codigo, datos.titulo, datos.plantaId ?? null, cargoId, datos.cargo, datos.familia,
          datos.headcount, datos.prioridad, datos.fechaRequerida ?? null, solicitanteId,
          datos.analistaId ?? null, datos.descripcion, datos.ubicacion, datos.modalidad,
          datos.funciones, datos.requisitos, datos.beneficios, datos.sueldoRango,
          JSON.stringify(datos.filtros ?? []),
        ],
      );
      return (await repo.obtenerRequisicion(fila.id))!;
    },

    async actualizarRequisicion(id, datos, cargoId) {
      const filas = await consultar<{ id: string }>(
        `update public.requisiciones
            set titulo = $2, planta_id = $3, cargo_id = $4, cargo = $5, familia = $6,
                headcount = $7, prioridad = $8, fecha_requerida = $9,
                analista_id = $10, descripcion = $11, ubicacion = $12, modalidad = $13,
                funciones = $14, requisitos = $15, beneficios = $16, sueldo_rango = $17,
                filtros = $18, actualizado_en = now()
          where id = $1 and estado in ('borrador', 'pendiente') returning id`,
        [
          id, datos.titulo, datos.plantaId ?? null, cargoId, datos.cargo, datos.familia,
          datos.headcount, datos.prioridad, datos.fechaRequerida ?? null,
          datos.analistaId ?? null, datos.descripcion, datos.ubicacion, datos.modalidad,
          datos.funciones, datos.requisitos, datos.beneficios, datos.sueldoRango,
          JSON.stringify(datos.filtros ?? []),
        ],
      );
      return filas.length ? repo.obtenerRequisicion(id) : null;
    },

    async cambiarEstado(id, estado, motivo = null) {
      const filas = await consultar<{ id: string }>(
        `update public.requisiciones
            set estado = $2, motivo_rechazo = $3,
                fecha_publicacion = case when $2 = 'publicada' then coalesce(fecha_publicacion, now()) else fecha_publicacion end,
                actualizado_en = now()
          where id = $1 returning id`,
        [id, estado, motivo],
      );
      return filas.length ? repo.obtenerRequisicion(id) : null;
    },

    async registrarAprobacion(id, actorId, decision, comentario) {
      await consultar(
        `insert into public.requisicion_aprobaciones (requisicion_id, actor_id, decision, comentario)
         values ($1, $2, $3, $4)`,
        [id, actorId, decision, comentario],
      );
    },
  };
  return repo;
}
