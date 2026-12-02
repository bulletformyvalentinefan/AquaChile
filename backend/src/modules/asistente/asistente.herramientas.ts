// Catálogo de herramientas del agente. El LLM elige; el backend valida
// argumentos, rol, pertenencia y ejecuta con los servicios existentes.
import { z } from 'zod';
import { ETAPAS_PLANNER, type Rol } from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { ServicioDocumentos } from '../documentos/documentos.service.js';
import type { RepoDashboard } from '../dashboard/dashboard.repository.js';
import type { ServicioExpediente } from '../expediente/expediente.service.js';
import { rutaCarpeta } from '../m365/carpetas.js';
import type { ServicioM365 } from '../m365/m365.service.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { ServicioPostulaciones } from '../postulaciones/postulaciones.service.js';
import type { Solicitud } from '../solicitudes/solicitudes.model.js';
import type { ServicioSolicitudes } from '../solicitudes/solicitudes.service.js';
import type { RepoUsuarios, Usuario } from '../usuarios/usuarios.repository.js';

export interface ContextoHerramienta {
  usuario: Usuario;
  conversacionId: string;
}

export interface DefinicionHerramienta {
  nombre: string;
  descripcion: string;
  argumentos: string;
  esquema: z.ZodTypeAny;
  roles: Rol[];
  requiereConfirmacion: boolean;
  resumir: (args: Record<string, unknown>) => string;
  ejecutar: (ctx: ContextoHerramienta, args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

export interface HerramientaCatalogo {
  nombre: string;
  descripcion: string;
  argumentos: string;
  requiereConfirmacion: boolean;
}

export interface DepsHerramientas {
  solicitudes: ServicioSolicitudes;
  postulaciones: ServicioPostulaciones;
  candidatos: RepoCandidatos;
  documentos: ServicioDocumentos;
  m365: ServicioM365;
  notificaciones: ServicioNotificaciones;
  usuarios: RepoUsuarios;
  expediente: ServicioExpediente;
  dashboard: RepoDashboard;
}

const ROLES_LECTURA: Rol[] = ['admin', 'analista', 'evaluador', 'jefatura'];
const ROLES_GESTION: Rol[] = ['admin', 'analista'];
const ROLES_POSTULACIONES_LECTURA: Rol[] = ['admin', 'analista', 'jefatura'];
const ROLES_EVALUACION: Rol[] = ['admin', 'analista', 'evaluador'];
const ROLES_ESTADO: Rol[] = ['admin', 'evaluador'];
// Jefatura consulta todo en lectura; no recibe observaciones psicolaborales.
const ROLES_ARCHIVOS: Rol[] = ['admin', 'analista', 'evaluador', 'jefatura'];
const ROLES_PLANNER: Rol[] = ['admin', 'analista', 'evaluador', 'jefatura'];

function esJefatura(usuario: Usuario): boolean {
  return usuario.rol === 'jefatura';
}

function compact(s: Solicitud, sinEnlaces = false) {
  return {
    id: s.id,
    candidatoNombre: s.candidatoNombre,
    cargo: s.cargo,
    familia: s.familia,
    estado: s.estado,
    etapaPlanner: s.etapaPlanner,
    responsable: s.responsableNombre,
    fechaEntrevista: s.fechaEntrevista,
    horaEntrevista: s.horaEntrevista,
    joinWebUrl: sinEnlaces ? '' : s.joinWebUrl,
    carpeta: sinEnlaces ? '' : s.sharepointFolderUrl,
    plannerTaskId: s.plannerTaskId,
    transcriptStatus: s.transcriptStatus,
    informeIaEstado: s.informeIaEstado,
    resultadoProceso: s.resultadoProceso,
    motivoCierre: s.motivoCierre,
    confirmacion: s.confirmacion,
    tieneEventoGoogle: Boolean(s.organizadorGoogleEventUrl || (s.calendarioTipo === 'google' && s.calendarEventUrl)),
  };
}

function compactPostulacion(p: {
  id: string; nombre: string; correo: string; telefono: string; cargo: string;
  familia: string; estado: string; mensaje: string; cvNombre: string | null;
  cvUrl: string | null; creadoEn: string; solicitudId?: string | null;
  coincidencias?: string[]; extracto?: string; sinTexto?: boolean;
}) {
  return {
    id: p.id, nombre: p.nombre, correo: p.correo, telefono: p.telefono,
    cargo: p.cargo, familia: p.familia, estado: p.estado, mensaje: p.mensaje,
    cvNombre: p.cvNombre, cvUrl: p.cvUrl, creadoEn: p.creadoEn,
    solicitudId: p.solicitudId ?? null,
    ...(p.coincidencias ? { coincidencias: p.coincidencias } : {}),
    ...(p.extracto ? { extracto: p.extracto } : {}),
    ...(p.sinTexto ? { sinTexto: true } : {}),
  };
}

// El agente ATS no necesita correo ni teléfono; además el resultado debe caber
// completo en el contexto del modelo.
function compactPostulacionAts(p: {
  id: string; nombre: string; cargo: string; cvNombre?: string | null;
  coincidencias?: string[]; extracto?: string; sinTexto?: boolean;
}) {
  return {
    postulacionId: p.id,
    nombre: p.nombre,
    cargo: p.cargo,
    tieneCv: Boolean(p.cvNombre),
    tieneTexto: !p.sinTexto,
    coincidencias: p.coincidencias ?? [],
    ...(p.extracto ? { extracto: p.extracto.slice(0, 120) } : {}),
  };
}

const vacio = z.object({}).strict();

export function crearHerramientas(deps: DepsHerramientas): DefinicionHerramienta[] {
  async function solicitudDe(id: string): Promise<Solicitud> {
    const s = await deps.solicitudes.obtener(id);
    if (!s) throw noEncontrado('Solicitud');
    return s;
  }

  // El evaluador solo opera sobre sus procesos; admin, analista y jefatura
  // mantienen el alcance que ya define cada servicio.
  function puedeVerSolicitud(usuario: Usuario, solicitud: Solicitud): boolean {
    return usuario.rol !== 'evaluador' || solicitud.responsableId === usuario.id;
  }

  async function exigirSolicitud(ctx: ContextoHerramienta, id: string): Promise<Solicitud> {
    const s = await solicitudDe(id);
    if (!puedeVerSolicitud(ctx.usuario, s)) throw noEncontrado('Solicitud');
    return s;
  }

  return [
    {
      nombre: 'buscar_persona',
      descripcion: 'Busca candidatos por nombre o correo y devuelve su última solicitud.',
      argumentos: '{"q": string, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120),
        limite: z.coerce.number().int().min(1).max(20).default(10),
      }).strict(),
      roles: ROLES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Buscar a "${String(a.q)}"`,
      ejecutar: async (ctx, args) => {
        const q = String(args.q);
        const limite = Number(args.limite ?? 10);
        if (ctx.usuario.rol === 'evaluador') {
          const propias = await deps.solicitudes.listar({ q, responsableId: ctx.usuario.id, limit: limite });
          return {
            total: propias.length,
            resultados: propias.map((s) => ({
              candidatoId: s.candidatoId, nombre: s.candidatoNombre,
              cargo: s.cargo, familia: s.familia,
              solicitudId: s.id, estado: s.estado, etapaPlanner: s.etapaPlanner,
            resultadoProceso: s.resultadoProceso, confirmacion: s.confirmacion,
            })),
          };
        }
        const candidatos = await deps.candidatos.listar({ q, limit: limite });
        const resultados = await Promise.all(candidatos.map(async (c) => {
          const s = await deps.solicitudes.obtenerUltimaPorCandidato(c.id);
          return {
            candidatoId: c.id, nombre: c.nombre,
            correo: c.correo,
            cargo: c.cargo, familia: c.familia,
            solicitudId: s?.id ?? null, estado: s?.estado ?? null,
            etapaPlanner: s?.etapaPlanner ?? null,
            resultadoProceso: s?.resultadoProceso ?? null,
            confirmacion: s?.confirmacion ?? null,
          };
        }));
        return { total: resultados.length, resultados };
      },
    },

    {
      nombre: 'ver_ficha',
      descripcion: 'Abre la ficha consolidada de una persona con candidato/solicitud. Para una postulación Pendiente que aún no tiene ficha, usa ver_postulacion.',
      argumentos: '{"solicitudId"?: uuid, "candidatoId"?: uuid}',
      esquema: z.object({
        solicitudId: z.uuid().optional(),
        candidatoId: z.uuid().optional(),
      }).strict().refine((d) => Boolean(d.solicitudId || d.candidatoId), {
        message: 'Indica solicitudId o candidatoId',
      }),
      roles: ROLES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Abrir la ficha ${a.solicitudId ? `de la solicitud ${String(a.solicitudId)}` : `del candidato ${String(a.candidatoId)}`}`,
      ejecutar: async (ctx, args) => {
        const solicitudId = typeof args.solicitudId === 'string' ? args.solicitudId : null;
        const candidatoId = typeof args.candidatoId === 'string'
          ? args.candidatoId
          : (await exigirSolicitud(ctx, solicitudId!)).candidatoId;
        const exp = await deps.expediente.obtener(candidatoId, ctx.usuario);
        const jefatura = esJefatura(ctx.usuario);
        const propias = ctx.usuario.rol === 'evaluador'
          ? exp.solicitudes.filter((s) => puedeVerSolicitud(ctx.usuario, s))
          : exp.solicitudes;
        if (ctx.usuario.rol === 'evaluador' && propias.length === 0) throw noEncontrado('Candidato');
        const ids = new Set(propias.map((s) => s.id));
        return {
          candidato: {
            id: exp.candidato.id, nombre: exp.candidato.nombre,
            correo: exp.candidato.correo,
            telefono: exp.candidato.telefono,
            cargo: exp.candidato.cargo, familia: exp.candidato.familia,
          },
          solicitudes: propias.map((s) => compact(s)),
          evaluaciones: exp.evaluaciones
            .filter((e) => ids.has(e.solicitudId))
            .map((e) => ({
              id: e.id, solicitudId: e.solicitudId, fecha: e.fechaEvaluacion,
              resultado: e.resultado, estado: e.estado,
              observaciones: jefatura ? '' : e.observaciones,
            })),
          documentos: exp.documentos
            .filter((d) => ids.has(d.solicitudId))
            .map((d) => ({ tipo: d.tipo, nombre: d.nombreOriginal, url: d.url })),
          proximaAccion: exp.proximaAccion,
        };
      },
    },

    {
      nombre: 'listar_solicitudes',
      descripcion: 'Lista las solicitudes de evaluación (procesos o fichas), opcionalmente filtradas por estado, etapa, responsable, texto, entrevistas o evaluación pendiente. El evaluador solo ve las suyas.',
      argumentos: '{"estado"?: "Pendiente" | "En proceso" | "Finalizada", "etapa"?: string, "responsableId"?: uuid, "responsable"?: string, "q"?: string, "sinResponsable"?: boolean, "entrevista"?: "hoy" | "proximos7", "evaluacionPendiente"?: boolean, "desde"?: "YYYY-MM-DD", "hasta"?: "YYYY-MM-DD", "limite"?: number}',
      esquema: z.object({
        estado: z.enum(['Pendiente', 'En proceso', 'Finalizada']).optional(),
        etapa: z.enum(ETAPAS_PLANNER).optional(),
        responsableId: z.uuid().optional(),
        responsable: z.string().trim().min(1).max(120).optional(),
        q: z.string().trim().min(1).max(120).optional(),
        sinResponsable: z.boolean().optional(),
        entrevista: z.enum(['hoy', 'proximos7']).optional(),
        evaluacionPendiente: z.boolean().optional(),
        desde: z.iso.date().optional(),
        hasta: z.iso.date().optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: ROLES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Listar solicitudes ${a.estado ? `en estado ${String(a.estado)}` : 'de todos los estados'}`,
      ejecutar: async (ctx, args) => {
        const limite = Number(args.limite ?? 20);
        let responsableId = args.responsableId ? String(args.responsableId) : undefined;
        if (!responsableId && typeof args.responsable === 'string') {
          const buscado = args.responsable.trim().toLowerCase();
          const usuarios = await deps.usuarios.listar();
          responsableId = usuarios.find((u) => u.nombre.toLowerCase().includes(buscado)
            || u.correo.toLowerCase().includes(buscado))?.id;
        }
        const filtros = {
          ...(args.estado ? { estado: args.estado as Solicitud['estado'] } : {}),
          ...(args.etapa ? { etapa: args.etapa as Solicitud['etapaPlanner'] } : {}),
          ...(typeof args.q === 'string' ? { q: args.q } : {}),
          ...(args.sinResponsable === true ? { sinResponsable: 'true' as const } : {}),
          ...(args.entrevista ? { entrevista: args.entrevista as 'hoy' | 'proximos7' } : {}),
          ...(args.evaluacionPendiente === true ? { evaluacionPendiente: 'true' as const } : {}),
          ...(typeof args.desde === 'string' ? { desde: args.desde } : {}),
          ...(typeof args.hasta === 'string' ? { hasta: args.hasta } : {}),
          ...(ctx.usuario.rol === 'evaluador'
            ? { responsableId: ctx.usuario.id }
            : (responsableId ? { responsableId } : {})),
        };
        const lista = await deps.solicitudes.listar({ limit: limite, ...filtros });
        return {
          total: lista.length,
          posiblementeHayMas: lista.length === limite,
          solicitudes: lista.map((s) => compact(s)),
        };
      },
    },

    {
      nombre: 'listar_postulaciones',
      descripcion: 'Lista las postulaciones del formulario público (ATS), opcionalmente filtradas por estado, texto, cargo, familia o fecha de recepción. Para "hoy" usa desde y hasta con la fecha de Chile.',
      argumentos: '{"estado"?: "Pendiente" | "Aceptada" | "Rechazada", "q"?: string, "cargo"?: string, "familia"?: string, "desde"?: "YYYY-MM-DD", "hasta"?: "YYYY-MM-DD", "limite"?: number}',
      esquema: z.object({
        estado: z.enum(['Pendiente', 'Aceptada', 'Rechazada']).optional(),
        q: z.string().trim().min(1).max(120).optional(),
        cargo: z.string().trim().min(1).max(120).optional(),
        familia: z.string().trim().min(1).max(60).optional(),
        desde: z.iso.date().optional(),
        hasta: z.iso.date().optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: ROLES_POSTULACIONES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Listar postulaciones ${a.estado ? `en estado ${String(a.estado)}` : 'de todos los estados'}`,
      ejecutar: async (_ctx, args) => {
        const estado = args.estado as 'Pendiente' | 'Aceptada' | 'Rechazada' | undefined;
        const limite = Number(args.limite ?? 20);
        const [lista, totalEstado] = await Promise.all([
          deps.postulaciones.listar({
            estado,
            limit: limite,
            ...(typeof args.q === 'string' ? { q: args.q } : {}),
            ...(typeof args.cargo === 'string' ? { cargo: args.cargo } : {}),
            ...(typeof args.familia === 'string' ? { familia: args.familia } : {}),
            ...(typeof args.desde === 'string' ? { desde: args.desde } : {}),
            ...(typeof args.hasta === 'string' ? { hasta: args.hasta } : {}),
          }),
          deps.postulaciones.contar(estado),
        ]);
        const filtroAdicional = Boolean(args.q || args.cargo || args.familia || args.desde || args.hasta);
        return {
          // El total global solo sirve cuando el filtro es el estado; con fechas
          // o cargo, el conteo real es el de la lista acotada por el límite.
          total: filtroAdicional ? lista.length : totalEstado,
          posiblementeHayMas: lista.length === limite,
          postulaciones: lista.map(compactPostulacion),
        };
      },
    },

    {
      nombre: 'buscar_postulacion',
      descripcion: 'Busca postulaciones por nombre o correo, incluidas las Pendientes que todavía no tienen ficha. Devuelve id, solicitudId, estado, fecha y si tiene CV. Para leer el CV usa ver_postulacion.',
      argumentos: '{"q": string, "estado"?: "Pendiente" | "Aceptada" | "Rechazada", "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120),
        estado: z.enum(['Pendiente', 'Aceptada', 'Rechazada']).optional(),
        limite: z.coerce.number().int().min(1).max(20).default(10),
      }).strict(),
      roles: ROLES_POSTULACIONES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Buscar postulación de "${String(a.q)}"`,
      ejecutar: async (_ctx, args) => {
        const estado = args.estado as 'Pendiente' | 'Aceptada' | 'Rechazada' | undefined;
        const lista = await deps.postulaciones.listar({
          q: String(args.q),
          estado,
          limit: Number(args.limite ?? 10),
        });
        return { total: lista.length, postulaciones: lista.map(compactPostulacion) };
      },
    },

    {
      nombre: 'ver_postulacion',
      descripcion: 'Abre una postulación por id, incluyendo su CV y texto extraído. Úsala para leer el CV de una postulación Pendiente que todavía no tiene ficha.',
      argumentos: '{"postulacionId": uuid}',
      esquema: z.object({ postulacionId: z.uuid() }).strict(),
      roles: ROLES_POSTULACIONES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Abrir la postulación ${String(a.postulacionId)}`,
      ejecutar: async (_ctx, args) => {
        const p = await deps.postulaciones.obtenerDetalle(String(args.postulacionId));
        return {
          total: 1,
          postulaciones: [compactPostulacion(p)],
          cvTexto: p.cvTexto?.slice(0, 8000) ?? null,
        };
      },
    },

    {
      nombre: 'buscar_postulaciones_ats',
      descripcion: 'Filtra postulaciones por cargo y palabras clave del CV. Si el filtro es "según el cargo de postular", pasa postulacionId de la postulación revisada y el servidor toma su cargo; no uses por defecto el cargo de la ficha activa. Devuelve coincidencias y un extracto, no el CV completo. Para leer el CV de una persona usa ver_postulacion. No rechaza ni cambia estados.',
      argumentos: '{"cargo"?: string, "postulacionId"?: uuid, "keywords": string[], "modo"?: "todas" | "alguna" | "excluir", "limite"?: number}',
      esquema: z.object({
        cargo: z.string().trim().max(120).optional(),
        postulacionId: z.uuid().optional(),
        keywords: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
        modo: z.enum(['todas', 'alguna', 'excluir']).default('todas'),
        limite: z.coerce.number().int().min(1).max(50).default(50),
      }).strict(),
      roles: ROLES_POSTULACIONES_LECTURA,
      requiereConfirmacion: false,
      resumir: (a) => `Buscar CVs ${a.cargo ? `de "${String(a.cargo)}"` : a.postulacionId ? 'de la postulación revisada' : 'de postulaciones'} con ${(a.keywords as string[]).join(', ')}`,
      ejecutar: async (_ctx, args) => {
        const limite = Number(args.limite ?? 50);
        const modo = args.modo as 'todas' | 'alguna' | 'excluir';
        // La postulación revisada manda sobre el cargo de la ficha activa.
        const anclada = args.postulacionId
          ? await deps.postulaciones.obtenerDetalle(String(args.postulacionId))
          : null;
        const cargo = anclada?.cargo ?? (typeof args.cargo === 'string' ? args.cargo : undefined);
        const lista = await deps.postulaciones.listar({
          estado: 'Pendiente',
          ...(cargo ? { cargo } : {}),
          keywords: args.keywords as string[],
          modo,
          // Para la revisión ATS se necesitan ambos lados: coincidentes y no coincidentes.
          soloCoincidencias: false,
          limit: limite,
          offset: 0,
        });
        const sinTexto = lista.filter((p) => p.sinTexto);
        const conTexto = lista.filter((p) => !p.sinTexto);
        const noCoincide = (p: (typeof lista)[number]) => modo === 'excluir'
          ? (p.coincidencias?.length ?? 0) > 0
          : (p.coincidencias?.length ?? 0) === 0;
        const noCoincidentes = conTexto.filter(noCoincide);
        const coincidentes = conTexto.filter((p) => !noCoincide(p));
        const muestra = (items: typeof lista) => items.slice(0, 8).map(compactPostulacionAts);
        return {
          filtro: {
            cargo: cargo ?? null,
            postulacionId: args.postulacionId ?? null,
            keywords: args.keywords,
            modo,
          },
          totalAnalizados: lista.length,
          posiblementeHayMas: lista.length === limite,
          coincidentes: { total: coincidentes.length, muestra: muestra(coincidentes) },
          noCoincidentes: { total: noCoincidentes.length, muestra: muestra(noCoincidentes) },
          sinTexto: { total: sinTexto.length, muestra: muestra(sinTexto) },
        };
      },
    },

    {
      nombre: 'rechazar_postulaciones_por_filtro',
      descripcion: 'Propone rechazar postulaciones concretas que no coinciden con un filtro ATS. Verifica en el servidor que cada ID siga pendiente y realmente no coincida. Nunca se ejecuta sin Permitir. La ausencia de palabras clave no prueba falta de experiencia: explica el filtro y pide revisión.',
      argumentos: '{"postulacionIds": uuid[], "cargo"?: string, "keywords": string[], "modo"?: "todas" | "alguna" | "excluir", "motivo"?: string}',
      esquema: z.object({
        postulacionIds: z.array(z.uuid()).min(1).max(20),
        cargo: z.string().trim().max(120).optional(),
        keywords: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
        modo: z.enum(['todas', 'alguna', 'excluir']).default('todas'),
        motivo: z.string().trim().max(500).default(''),
      }).strict(),
      roles: ROLES_GESTION,
      requiereConfirmacion: true,
      resumir: (a) => {
        const total = (a.postulacionIds as string[]).length;
        const filtro = [a.cargo, ...(a.keywords as string[])].filter(Boolean).join(', ');
        return `Rechazar ${total} ${total === 1 ? 'postulación' : 'postulaciones'} que no ${total === 1 ? 'coincide' : 'coinciden'} con el filtro "${filtro}". La ausencia de palabras clave no prueba falta de experiencia.`;
      },
      ejecutar: async (ctx, args) => {
        const ids = args.postulacionIds as string[];
        const motivo = String(args.motivo ?? '');
        const modo = args.modo as 'todas' | 'alguna' | 'excluir';
        const pendientes = await deps.postulaciones.listar({
          estado: 'Pendiente',
          ...(typeof args.cargo === 'string' ? { cargo: args.cargo } : {}),
          keywords: args.keywords as string[],
          modo,
          // Se piden todos para poder verificar tanto coincidentes como no coincidentes.
          soloCoincidencias: false,
          limit: 200,
          offset: 0,
        });
        const porId = new Map(pendientes.map((p) => [p.id, p]));
        const rechazadas: string[] = [];
        const errores: { id: string; error: string }[] = [];
        for (const id of ids) {
          const postulacion = porId.get(id);
          if (!postulacion) {
            errores.push({ id, error: 'La postulación no existe o ya no está pendiente' });
            continue;
          }
          if (postulacion.sinTexto) {
            errores.push({ id, error: 'El CV no tiene texto extraído; requiere revisión manual' });
            continue;
          }
          const coincide = (postulacion.coincidencias?.length ?? 0) > 0;
          const noCoincide = modo === 'excluir' ? coincide : !coincide;
          if (!noCoincide) {
            errores.push({ id, error: 'La postulación sí coincide con el filtro; no se rechazó' });
            continue;
          }
          try {
            await deps.postulaciones.rechazar(id, motivo, ctx.usuario);
            rechazadas.push(id);
          } catch (error) {
            errores.push({ id, error: error instanceof Error ? error.message : 'Error desconocido' });
          }
        }
        return { total: ids.length, rechazadas, errores };
      },
    },

    {
      nombre: 'ver_carpeta',
      descripcion: 'Revisa la carpeta de SharePoint de una solicitud y sus documentos.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: ROLES_ARCHIVOS,
      requiereConfirmacion: false,
      resumir: (a) => `Revisar la carpeta de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        const s = await exigirSolicitud(ctx, String(args.solicitudId));
        const ruta = s.sharepointFolderPath ?? rutaCarpeta(s).join('/');
        const [archivos, documentos] = await Promise.all([
          deps.m365.archivos(ruta),
          deps.documentos.listar(s.id),
        ]);
        return {
          ruta,
          url: s.sharepointFolderUrl,
          archivos: archivos.map((a) => ({ nombre: a.nombre, esCarpeta: a.esCarpeta, tamano: a.tamano })),
          documentos: documentos.map((d) => ({ tipo: d.tipo, nombre: d.nombreOriginal })),
        };
      },
    },

    {
      nombre: 'ver_correos',
      descripcion: 'Lista los correos enviados o pendientes de una solicitud.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: ROLES_ARCHIVOS,
      requiereConfirmacion: false,
      resumir: (a) => `Revisar los correos de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const mensajes = await deps.notificaciones.listar({ solicitudId: String(args.solicitudId), limit: 20 });
        return {
          mensajes: mensajes.map((m) => ({
            destinatario: m.destinatario, plantilla: m.plantilla, estado: m.estado,
            entregaEstado: m.entregaEstado, ultimoError: m.ultimoError, creadoEn: m.creadoEn,
          })),
        };
      },
    },

    {
      nombre: 'ver_planner',
      descripcion: 'Muestra el tablero de Planner y las tareas visibles para el usuario.',
      argumentos: '{}',
      esquema: vacio,
      roles: ROLES_PLANNER,
      requiereConfirmacion: false,
      resumir: () => 'Revisar el tablero de Planner',
      ejecutar: async (ctx) => {
        const tablero = await deps.m365.tablero(ctx.usuario);
        // Un tablero grande no debe inflar el mensaje ni el prompt del modelo.
        // shortcut: la vista de chat muestra hasta 100 tareas; totalTareas da el total.
        const totalTareas = tablero.tareas.length;
        return {
          ...tablero,
          tareas: tablero.tareas.slice(0, 100),
          totalTareas,
          truncado: totalTareas > 100,
        };
      },
    },

    {
      nombre: 'ver_estadisticas',
      descripcion: 'Devuelve los indicadores del panel según el rol del usuario.',
      argumentos: '{}',
      esquema: vacio,
      roles: ROLES_LECTURA,
      requiereConfirmacion: false,
      resumir: () => 'Revisar los indicadores del panel',
      ejecutar: async (ctx) => ({ panel: await deps.dashboard.obtener(ctx.usuario) }),
    },

    {
      nombre: 'listar_usuarios',
      descripcion: 'Lista los evaluadores disponibles para asignar una solicitud. Un analista no puede ser responsable; solo un evaluador o admin.',
      argumentos: '{}',
      esquema: vacio,
      roles: ROLES_GESTION,
      requiereConfirmacion: false,
      resumir: () => 'Listar evaluadores disponibles',
      ejecutar: async () => ({ evaluadores: await deps.usuarios.listar('evaluador') }),
    },

    {
      nombre: 'cambiar_estado',
      descripcion: 'Cambia el estado de una solicitud. Para finalizarla hay que completar la evaluación desde la consola.',
      argumentos: '{"solicitudId": uuid, "estado": "Pendiente" | "En proceso"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        estado: z.enum(['Pendiente', 'En proceso']),
      }).strict(),
      roles: ROLES_ESTADO,
      requiereConfirmacion: true,
      resumir: (a) => `Cambiar la solicitud ${String(a.solicitudId)} a estado ${String(a.estado)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const s = await deps.solicitudes.cambiarEstado(String(args.solicitudId), args.estado as never, ctx.usuario);
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'mover_planner',
      descripcion: 'Mueve una tarjeta de Planner a otra etapa del proceso. No crea la reunión de Teams; para agendar con hora usa agendar_entrevista.',
      argumentos: '{"solicitudId": uuid, "etapa": string, "fechaEntrevista"?: "YYYY-MM-DD"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        etapa: z.enum(ETAPAS_PLANNER),
        fechaEntrevista: z.iso.date().optional(),
      }).strict(),
      roles: ROLES_EVALUACION,
      requiereConfirmacion: true,
      resumir: (a) => `Mover la solicitud ${String(a.solicitudId)} a ${String(a.etapa)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const s = await deps.solicitudes.moverPlanner(String(args.solicitudId), {
          etapa: args.etapa as never,
          fechaEntrevista: (args.fechaEntrevista as string | undefined) ?? undefined,
        }, ctx.usuario);
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'asignar_responsable',
      descripcion: 'Asigna o cambia el evaluador responsable de una solicitud.',
      argumentos: '{"solicitudId": uuid, "responsableId": uuid}',
      esquema: z.object({ solicitudId: z.uuid(), responsableId: z.uuid() }).strict(),
      roles: ROLES_GESTION,
      requiereConfirmacion: true,
      resumir: (a) => `Asignar la solicitud ${String(a.solicitudId)} al responsable ${String(a.responsableId)}`,
      ejecutar: async (_ctx, args) => {
        const responsable = await deps.usuarios.obtener(String(args.responsableId));
        if (!responsable || (responsable.rol !== 'evaluador' && responsable.rol !== 'admin')) {
          throw new HttpError(400, 'El responsable debe ser un evaluador o admin');
        }
        const s = await deps.solicitudes.actualizar(String(args.solicitudId), { responsableId: String(args.responsableId) });
        if (!s) throw noEncontrado('Solicitud');
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'aceptar_postulacion',
      descripcion: 'Acepta una postulación y crea el candidato, la solicitud y la carpeta.',
      argumentos: '{"postulacionId": uuid, "responsableId": uuid}',
      esquema: z.object({ postulacionId: z.uuid(), responsableId: z.uuid() }).strict(),
      roles: ROLES_GESTION,
      requiereConfirmacion: true,
      resumir: (a) => `Aceptar la postulación ${String(a.postulacionId)}`,
      ejecutar: async (ctx, args) => {
        const p = await deps.postulaciones.aceptar(String(args.postulacionId), String(args.responsableId), ctx.usuario);
        return { postulacion: compactPostulacion(p) };
      },
    },

    {
      nombre: 'rechazar_postulacion',
      descripcion: 'Rechaza una postulación con un motivo opcional.',
      argumentos: '{"postulacionId": uuid, "motivo"?: string}',
      esquema: z.object({
        postulacionId: z.uuid(),
        motivo: z.string().trim().max(500).optional(),
      }).strict(),
      roles: ROLES_GESTION,
      requiereConfirmacion: true,
      resumir: (a) => `Rechazar la postulación ${String(a.postulacionId)}`,
      ejecutar: async (ctx, args) => {
        const p = await deps.postulaciones.rechazar(
          String(args.postulacionId),
          typeof args.motivo === 'string' ? args.motivo : undefined,
          ctx.usuario,
        );
        return { postulacion: compactPostulacion(p) };
      },
    },

    {
      nombre: 'agendar_entrevista',
      descripcion: 'Agenda una entrevista de Teams y envía la invitación al candidato. El evaluador solo puede agendar sus solicitudes asignadas.',
      argumentos: '{"solicitudId": uuid, "fecha": "YYYY-MM-DD", "hora": "HH:mm"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        fecha: z.iso.date(),
        hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      }).strict(),
      roles: ROLES_EVALUACION,
      requiereConfirmacion: true,
      resumir: (a) => `Agendar entrevista de la solicitud ${String(a.solicitudId)} para ${String(a.fecha)} ${String(a.hora)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const r = await deps.m365.agendar(
          String(args.solicitudId),
          String(args.fecha),
          String(args.hora),
          ctx.usuario.correo,
        );
        return {
          solicitud: r.solicitud ? compact(r.solicitud) : null,
          joinWebUrl: r.joinWebUrl,
          nota: 'La reunión de Teams se crea en segundo plano; los enlaces aparecen en unos segundos.',
        };
      },
    },

    {
      nombre: 'enviar_correo',
      descripcion: 'Envía el correo de informe de selección de una solicitud al candidato.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: ROLES_EVALUACION,
      requiereConfirmacion: true,
      resumir: (a) => `Enviar el correo de informe de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        await deps.m365.enviarCorreoSolicitud(String(args.solicitudId), ctx.usuario);
        return { ok: true, mensaje: 'Correo encolado para envío.' };
      },
    },

    {
      nombre: 'generar_informe',
      descripcion: 'Genera el Excel de informe con la evaluación y las preguntas de la familia.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: ROLES_EVALUACION,
      requiereConfirmacion: true,
      resumir: (a) => `Generar el informe de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const d = await deps.m365.generarInforme(String(args.solicitudId), ctx.usuario);
        return { documento: { tipo: d.tipo, nombre: d.nombreOriginal, url: d.url } };
      },
    },

    {
      nombre: 'generar_informe_ia',
      descripcion: 'Analiza la transcripción con IA y genera el Excel con respuestas y citas.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: ROLES_EVALUACION,
      requiereConfirmacion: true,
      resumir: (a) => `Generar el informe IA de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        await exigirSolicitud(ctx, String(args.solicitudId));
        const d = await deps.m365.generarInformeIA(String(args.solicitudId), ctx.usuario);
        return { documento: { tipo: d.tipo, nombre: d.nombreOriginal, url: d.url } };
      },
    },
  ];
}

export function catalogoParaRol(herramientas: DefinicionHerramienta[], rol: Rol): HerramientaCatalogo[] {
  return herramientas
    .filter((h) => h.roles.includes(rol))
    .map((h) => ({
      nombre: h.nombre,
      descripcion: h.descripcion,
      argumentos: h.argumentos,
      requiereConfirmacion: h.requiereConfirmacion,
    }));
}

export function buscarHerramienta(
  herramientas: DefinicionHerramienta[],
  nombre: string,
): DefinicionHerramienta | undefined {
  return herramientas.find((h) => h.nombre === nombre);
}
