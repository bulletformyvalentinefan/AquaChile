// Catálogo de herramientas del agente. El LLM elige; el backend valida
// argumentos, rol, pertenencia y ejecuta con los servicios existentes.
import { z } from 'zod';
import {
  ESTADOS_SOLICITUD,
  ETAPAS_PLANNER,
  FAMILIAS_CARGO,
  type Rol,
} from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { ServicioDocumentos } from '../documentos/documentos.service.js';
import type { RepoDashboard } from '../dashboard/dashboard.repository.js';
import { RESULTADOS_EVALUACION } from '../evaluaciones/evaluaciones.model.js';
import type { ServicioEvaluaciones } from '../evaluaciones/evaluaciones.service.js';
import type { ServicioExpediente } from '../expediente/expediente.service.js';
import { rutaCarpeta } from '../m365/carpetas.js';
import type { ServicioM365 } from '../m365/m365.service.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { Postulacion } from '../postulaciones/postulaciones.model.js';
import type { ServicioPostulaciones } from '../postulaciones/postulaciones.service.js';
import { ESTADOS_REQUISICION } from '../s1/s1.model.js';
import type { ServicioS1 } from '../s1/s1.service.js';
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
  resumir: (args: Record<string, unknown>, ctx: ContextoHerramienta) => string | Promise<string>;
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
  evaluaciones: ServicioEvaluaciones;
  s1: ServicioS1;
}

const GESTION: Rol[] = ['admin', 'analista'];
const PERSONAS: Rol[] = ['admin', 'analista', 'evaluador'];
const TODOS: Rol[] = ['admin', 'analista', 'evaluador', 'jefatura'];
const GESTION_JEFATURA: Rol[] = ['admin', 'analista', 'jefatura'];

function compact(s: Solicitud) {
  return {
    id: s.id,
    candidatoId: s.candidatoId,
    candidatoNombre: s.candidatoNombre,
    cargo: s.cargo,
    familia: s.familia,
    estado: s.estado,
    etapaPlanner: s.etapaPlanner,
    responsable: s.responsableNombre,
    fechaEntrevista: s.fechaEntrevista,
    horaEntrevista: s.horaEntrevista,
    joinWebUrl: s.joinWebUrl,
    carpeta: s.sharepointFolderUrl,
    plannerTaskId: s.plannerTaskId,
    transcriptStatus: s.transcriptStatus,
    informeIaEstado: s.informeIaEstado,
    actualizadoEn: s.actualizadoEn,
  };
}

function compactPostulacion(p: Postulacion) {
  return {
    id: p.id,
    solicitudId: p.solicitudId ?? null,
    nombre: p.nombre,
    correo: p.correo,
    telefono: p.telefono,
    cargo: p.cargo,
    familia: p.familia,
    estado: p.estado,
    mensaje: p.mensaje,
    cvNombre: p.cvNombre,
    cvUrl: p.cvUrl,
    creadoEn: p.creadoEn,
    responsableNombre: p.responsableNombre ?? null,
    requisicionTitulo: p.requisicionTitulo ?? null,
  };
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const vacio = z.object({}).strict();

export function crearHerramientas(deps: DepsHerramientas): DefinicionHerramienta[] {
  async function solicitudDe(id: string, usuario: Usuario): Promise<Solicitud> {
    const s = await deps.solicitudes.obtener(id);
    if (!s) throw noEncontrado('Solicitud');
    if (usuario.rol === 'evaluador' && s.responsableId !== usuario.id) throw noEncontrado('Solicitud');
    if (usuario.rol === 'jefatura') throw noEncontrado('Solicitud');
    return s;
  }

  async function evaluacionDe(id: string, usuario: Usuario) {
    const evaluacion = await deps.evaluaciones.obtener(id);
    if (!evaluacion) throw noEncontrado('Evaluación');
    await solicitudDe(evaluacion.solicitudId, usuario);
    return evaluacion;
  }

  async function ficha(
    usuario: Usuario,
    solicitudId?: string,
    candidatoId?: string,
  ): Promise<Record<string, unknown>> {
    let solicitud: Solicitud | null = null;
    if (solicitudId) {
      solicitud = await solicitudDe(solicitudId, usuario);
    } else if (candidatoId) {
      const ultima = await deps.solicitudes.obtenerUltimaPorCandidato(candidatoId);
      if (!ultima) {
        if (usuario.rol === 'evaluador' || usuario.rol === 'jefatura') throw noEncontrado('Candidato');
        const candidato = await deps.candidatos.obtener(candidatoId);
        if (!candidato) throw noEncontrado('Candidato');
        return {
          candidato: {
            id: candidato.id, nombre: candidato.nombre, correo: candidato.correo,
            telefono: candidato.telefono, cargo: candidato.cargo, familia: candidato.familia,
          },
          solicitudes: [], evaluaciones: [], documentos: [],
          proximaAccion: 'Crear un proceso de evaluación',
        };
      }
      solicitud = ultima;
    }
    if (!solicitud) throw new HttpError(400, 'Indica solicitudId o candidatoId');
    if (usuario.rol === 'evaluador' && solicitud.responsableId !== usuario.id) throw noEncontrado('Solicitud');

    const exp = await deps.expediente.obtener(solicitud.candidatoId, usuario.rol);
    const solicitudes = usuario.rol === 'evaluador'
      ? exp.solicitudes.filter((s) => s.responsableId === usuario.id)
      : exp.solicitudes;
    const ids = new Set(solicitudes.map((s) => s.id));
    const ultima = solicitudes[0] ?? null;
    const proximaAccion = !ultima
      ? 'Crear un proceso de evaluación'
      : ultima.estado === 'Finalizada'
        ? 'Proceso cerrado'
        : !ultima.responsableId
          ? 'Asignar responsable'
          : !ultima.fechaEntrevista
            ? 'Agendar entrevista'
            : 'Registrar evaluación';
    return {
      candidato: {
        id: exp.candidato.id, nombre: exp.candidato.nombre, correo: exp.candidato.correo,
        telefono: exp.candidato.telefono, cargo: exp.candidato.cargo, familia: exp.candidato.familia,
      },
      solicitudes: solicitudes.map(compact),
      evaluaciones: exp.evaluaciones.filter((e) => ids.has(e.solicitudId)).map((e) => ({
        id: e.id, solicitudId: e.solicitudId, fecha: e.fechaEvaluacion,
        resultado: e.resultado, estado: e.estado, observaciones: e.observaciones,
      })),
      documentos: exp.documentos.filter((d) => ids.has(d.solicitudId)).map((d) => ({
        tipo: d.tipo, nombre: d.nombreOriginal, url: d.url,
      })),
      proximaAccion,
    };
  }

  async function nombreSolicitud(id: string, usuario: Usuario): Promise<string> {
    const s = await solicitudDe(id, usuario);
    return `${s.candidatoNombre} (${s.cargo})`;
  }

  async function nombrePostulacion(id: string): Promise<string> {
    const p = await deps.postulaciones.obtener(id);
    if (!p) throw noEncontrado('Postulación');
    return `${p.nombre} (${p.cargo})`;
  }

  return [
    {
      nombre: 'buscar_persona',
      descripcion: 'Busca candidatos ya registrados por nombre o correo. Para postulantes que aún no fueron aceptados usa buscar_postulante.',
      argumentos: '{"q": string, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120),
        limite: z.coerce.number().int().min(1).max(20).default(10),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: false,
      resumir: (a) => `Buscar a "${String(a.q)}"`,
      ejecutar: async (_ctx, args) => {
        const q = String(args.q);
        const limite = Number(args.limite ?? 10);
        const candidatos = await deps.candidatos.listar({ q, limit: limite });
        const resultados = await Promise.all(candidatos.map(async (c) => {
          const s = await deps.solicitudes.obtenerUltimaPorCandidato(c.id);
          return {
            candidatoId: c.id, nombre: c.nombre, correo: c.correo,
            cargo: c.cargo, familia: c.familia,
            solicitudId: s?.id ?? null, estado: s?.estado ?? null,
            etapaPlanner: s?.etapaPlanner ?? null,
          };
        }));
        return {
          total: resultados.length,
          limite,
          posiblementeHayMas: resultados.length === limite,
          resultados,
        };
      },
    },

    {
      nombre: 'buscar_postulante',
      descripcion: 'Busca postulaciones por nombre o correo, incluidas las pendientes. Devuelve el postulacionId para aceptar o rechazar.',
      argumentos: '{"q": string, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120),
        limite: z.coerce.number().int().min(1).max(20).default(10),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: false,
      resumir: (a) => `Buscar postulaciones de "${String(a.q)}"`,
      ejecutar: async (_ctx, args) => {
        const q = normalizar(String(args.q));
        const limite = Number(args.limite ?? 10);
        // shortcut: busca en las últimas 200 postulaciones; agregar filtro SQL si crece.
        const lista = await deps.postulaciones.listar({ limit: 200 });
        const encontradas = lista.filter((p) =>
          normalizar(p.nombre).includes(q) || normalizar(p.correo).includes(q),
        );
        return {
          total: encontradas.length,
          limite,
          posiblementeHayMas: lista.length === 200,
          postulaciones: encontradas.slice(0, limite).map(compactPostulacion),
        };
      },
    },

    {
      nombre: 'listar_candidatos',
      descripcion: 'Lista candidatos registrados, opcionalmente filtrados por nombre o correo.',
      argumentos: '{"q"?: string, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120).optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: false,
      resumir: () => 'Listar candidatos',
      ejecutar: async (_ctx, args) => {
        const limite = Number(args.limite ?? 20);
        const lista = await deps.candidatos.listar({
          ...(typeof args.q === 'string' ? { q: args.q } : {}),
          limit: limite,
        });
        return {
          total: lista.length,
          limite,
          posiblementeHayMas: lista.length === limite,
          candidatos: lista.map((c) => ({
            candidatoId: c.id, nombre: c.nombre, correo: c.correo, telefono: c.telefono,
            cargo: c.cargo, familia: c.familia,
          })),
        };
      },
    },

    {
      nombre: 'listar_solicitudes',
      descripcion: 'Lista las solicitudes internas (procesos de evaluación), con filtros por estado, responsable o sin responsable. El evaluador solo ve las suyas.',
      argumentos: '{"q"?: string, "estado"?: "Pendiente" | "En proceso" | "Finalizada", "etapa"?: string, "sinResponsable"?: boolean, "estancadas"?: boolean, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120).optional(),
        estado: z.enum(ESTADOS_SOLICITUD).optional(),
        etapa: z.enum(ETAPAS_PLANNER).optional(),
        sinResponsable: z.boolean().optional(),
        estancadas: z.boolean().optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: (a) => `Listar solicitudes${a.estado ? ` en estado ${String(a.estado)}` : ''}${a.sinResponsable ? ' sin responsable' : ''}`,
      ejecutar: async (ctx, args) => {
        const limite = Number(args.limite ?? 20);
        const lista = await deps.solicitudes.listar({
          ...(typeof args.q === 'string' ? { q: args.q } : {}),
          ...(typeof args.estado === 'string' ? { estado: args.estado as never } : {}),
          ...(typeof args.etapa === 'string' ? { etapa: args.etapa as never } : {}),
          ...(args.sinResponsable === true ? { sinResponsable: 'true' as const } : {}),
          ...(args.estancadas === true ? { estancadas: 'true' as const } : {}),
          ...(ctx.usuario.rol === 'evaluador' ? { responsableId: ctx.usuario.id } : {}),
          limit: limite,
        });
        return {
          total: lista.length,
          limite,
          posiblementeHayMas: lista.length === limite,
          solicitudes: lista.map(compact),
        };
      },
    },

    {
      nombre: 'ver_ficha',
      descripcion: 'Abre la ficha consolidada de una persona: solicitudes, evaluación, documentos y próxima acción. El evaluador solo ve sus solicitudes.',
      argumentos: '{"solicitudId"?: uuid, "candidatoId"?: uuid}',
      esquema: z.object({
        solicitudId: z.uuid().optional(),
        candidatoId: z.uuid().optional(),
      }).strict().refine((d) => Boolean(d.solicitudId || d.candidatoId), {
        message: 'Indica solicitudId o candidatoId',
      }),
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: (a) => `Abrir la ficha ${a.solicitudId ? `de la solicitud ${String(a.solicitudId)}` : `del candidato ${String(a.candidatoId)}`}`,
      ejecutar: async (ctx, args) => ficha(
        ctx.usuario,
        typeof args.solicitudId === 'string' ? args.solicitudId : undefined,
        typeof args.candidatoId === 'string' ? args.candidatoId : undefined,
      ),
    },

    {
      nombre: 'listar_postulaciones',
      descripcion: 'Lista las postulaciones recibidas, opcionalmente filtradas por estado. Devuelve el postulacionId para aceptar o rechazar.',
      argumentos: '{"estado"?: "Pendiente" | "Aceptada" | "Rechazada", "limite"?: number}',
      esquema: z.object({
        estado: z.enum(['Pendiente', 'Aceptada', 'Rechazada']).optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: false,
      resumir: (a) => `Listar postulaciones ${a.estado ? `en estado ${String(a.estado)}` : 'de todos los estados'}`,
      ejecutar: async (_ctx, args) => {
        const estado = args.estado as 'Pendiente' | 'Aceptada' | 'Rechazada' | undefined;
        const limite = Number(args.limite ?? 20);
        const lista = await deps.postulaciones.listar({ estado, limit: limite });
        return {
          total: lista.length,
          limite,
          posiblementeHayMas: lista.length === limite,
          postulaciones: lista.map(compactPostulacion),
        };
      },
    },

    {
      nombre: 'ver_carpeta',
      descripcion: 'Revisa la carpeta de SharePoint de una solicitud y sus documentos.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: (a) => `Revisar la carpeta de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const ruta = s.sharepointFolderPath ?? rutaCarpeta(s).join('/');
        const [archivos, documentos] = await Promise.all([
          deps.m365.archivos(ruta),
          deps.documentos.listar(s.id),
        ]);
        return {
          ruta,
          url: s.sharepointFolderUrl,
          archivos: archivos.map((a) => ({ nombre: a.nombre, esCarpeta: a.esCarpeta, url: a.url, tamano: a.tamano })),
          documentos: documentos.map((d) => ({ tipo: d.tipo, nombre: d.nombreOriginal, url: d.url })),
        };
      },
    },

    {
      nombre: 'ver_correos',
      descripcion: 'Lista los correos enviados o pendientes de una solicitud.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: (a) => `Revisar los correos de la solicitud ${String(a.solicitudId)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const mensajes = await deps.notificaciones.listar({ solicitudId: s.id, limit: 20 });
        return {
          total: mensajes.length,
          limite: 20,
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
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: () => 'Revisar el tablero de Planner',
      ejecutar: async (ctx) => {
        const tablero = await deps.m365.tablero(ctx.usuario);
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
      roles: TODOS,
      requiereConfirmacion: false,
      resumir: () => 'Revisar los indicadores del panel',
      ejecutar: async (ctx) => ({ panel: await deps.dashboard.obtener(ctx.usuario) }),
    },

    {
      nombre: 'listar_usuarios',
      descripcion: 'Lista los evaluadores disponibles para asignar una solicitud.',
      argumentos: '{}',
      esquema: vacio,
      roles: GESTION,
      requiereConfirmacion: false,
      resumir: () => 'Listar evaluadores disponibles',
      ejecutar: async () => ({ evaluadores: await deps.usuarios.listar('evaluador') }),
    },

    {
      nombre: 'ver_catalogos',
      descripcion: 'Devuelve plantas, familias y cargos disponibles para crear o editar una requisición.',
      argumentos: '{}',
      esquema: vacio,
      roles: GESTION_JEFATURA,
      requiereConfirmacion: false,
      resumir: () => 'Revisar catálogos de cargos y plantas',
      ejecutar: async () => deps.s1.catalogos() as unknown as Record<string, unknown>,
    },

    {
      nombre: 'ver_perfiles',
      descripcion: 'Lista los perfiles de cargo versionados, opcionalmente para un cargo.',
      argumentos: '{"cargoId"?: uuid, "limite"?: number}',
      esquema: z.object({
        cargoId: z.uuid().optional(),
        limite: z.coerce.number().int().min(1).max(20).default(10),
      }).strict(),
      roles: PERSONAS,
      requiereConfirmacion: false,
      resumir: () => 'Revisar perfiles de cargo',
      ejecutar: async (_ctx, args) => {
        const limite = Number(args.limite ?? 10);
        const lista = await deps.s1.listarPerfiles(
          typeof args.cargoId === 'string' ? args.cargoId : undefined,
        );
        return {
          total: lista.length,
          limite,
          posiblementeHayMas: lista.length > limite,
          perfiles: lista.slice(0, limite),
        };
      },
    },

    {
      nombre: 'listar_requisiciones',
      descripcion: 'Lista las requisiciones. La jefatura solo ve las que ella creó.',
      argumentos: '{"q"?: string, "estado"?: string, "limite"?: number}',
      esquema: z.object({
        q: z.string().trim().min(2).max(120).optional(),
        estado: z.enum(ESTADOS_REQUISICION).optional(),
        limite: z.coerce.number().int().min(1).max(50).default(20),
      }).strict(),
      roles: GESTION_JEFATURA,
      requiereConfirmacion: false,
      resumir: () => 'Listar requisiciones',
      ejecutar: async (ctx, args) => {
        const limite = Number(args.limite ?? 20);
        const lista = await deps.s1.listarRequisiciones({
          ...(typeof args.q === 'string' ? { q: args.q } : {}),
          ...(typeof args.estado === 'string' ? { estado: args.estado as never } : {}),
          limit: limite,
        }, ctx.usuario);
        return {
          total: lista.length,
          limite,
          posiblementeHayMas: lista.length === limite,
          requisiciones: lista.map((r) => ({
            id: r.id, codigo: r.codigo, titulo: r.titulo, cargo: r.cargo,
            familia: r.familia, estado: r.estado, headcount: r.headcount,
            prioridad: r.prioridad, creadoEn: r.creadoEn,
          })),
        };
      },
    },

    {
      nombre: 'ver_requisicion',
      descripcion: 'Abre el detalle de una requisición.',
      argumentos: '{"id": uuid}',
      esquema: z.object({ id: z.uuid() }).strict(),
      roles: GESTION_JEFATURA,
      requiereConfirmacion: false,
      resumir: (a) => `Abrir la requisición ${String(a.id)}`,
      ejecutar: async (ctx, args) => ({
        requisicion: await deps.s1.obtenerRequisicion(String(args.id), ctx.usuario),
      }),
    },

    {
      nombre: 'cambiar_estado',
      descripcion: 'Cambia el estado de una solicitud. Para finalizarla hay que completar la evaluación desde la consola.',
      argumentos: '{"solicitudId": uuid, "estado": "Pendiente" | "En proceso"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        estado: z.enum(['Pendiente', 'En proceso']),
      }).strict(),
      roles: ['admin', 'evaluador'],
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Cambiar a estado ${String(a.estado)} la solicitud de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const actualizada = await deps.solicitudes.cambiarEstado(s.id, args.estado as never, ctx.usuario);
        return { solicitud: compact(actualizada) };
      },
    },

    {
      nombre: 'mover_planner',
      descripcion: 'Mueve una tarjeta de Planner a otra etapa del proceso. Respeta las transiciones y permisos existentes.',
      argumentos: '{"solicitudId": uuid, "etapa": string, "fechaEntrevista"?: "YYYY-MM-DD"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        etapa: z.enum(ETAPAS_PLANNER),
        fechaEntrevista: z.iso.date().optional(),
      }).strict(),
      roles: ['admin', 'analista', 'evaluador'],
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Mover a ${String(a.etapa)} la solicitud de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const actualizada = await deps.solicitudes.moverPlanner(s.id, {
          etapa: args.etapa as never,
          fechaEntrevista: (args.fechaEntrevista as string | undefined) ?? undefined,
        }, ctx.usuario);
        return { solicitud: compact(actualizada) };
      },
    },

    {
      nombre: 'registrar_entrevista',
      descripcion: 'Registra una entrevista agendada fuera de Teams (Google Calendar o agenda local).',
      argumentos: '{"solicitudId": uuid, "fecha": "YYYY-MM-DD", "hora": "HH:mm", "calendario": "google" | "local", "eventUrl"?: url, "eventId"?: string}',
      esquema: z.object({
        solicitudId: z.uuid(),
        fecha: z.iso.date(),
        hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        calendario: z.enum(['google', 'local']),
        eventUrl: z.url().optional(),
        eventId: z.string().trim().max(500).optional(),
      }).strict(),
      roles: ['admin', 'analista', 'evaluador'],
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Registrar entrevista de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)} para ${String(a.fecha)} ${String(a.hora)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const actualizada = await deps.solicitudes.registrarEntrevista(s.id, {
          fecha: String(args.fecha),
          hora: String(args.hora),
          calendario: args.calendario as 'google' | 'local',
          ...(typeof args.eventUrl === 'string' ? { eventUrl: args.eventUrl } : {}),
          ...(typeof args.eventId === 'string' ? { eventId: args.eventId } : {}),
        }, ctx.usuario);
        return { solicitud: compact(actualizada) };
      },
    },

    {
      nombre: 'registrar_evaluacion',
      descripcion: 'Registra una evaluación psicolaboral como Borrador. Nunca la marca Completada: eso lo hace la persona en la consola.',
      argumentos: '{"solicitudId": uuid, "fechaEvaluacion"?: "YYYY-MM-DD", "resultado": "Recomendado" | "Recomendado con observaciones" | "No recomendado", "observaciones"?: string}',
      esquema: z.object({
        solicitudId: z.uuid(),
        fechaEvaluacion: z.iso.date().optional(),
        resultado: z.enum(RESULTADOS_EVALUACION),
        observaciones: z.string().trim().max(1000).default(''),
        estado: z.literal('Borrador').default('Borrador'),
      }).strict(),
      roles: ['admin', 'evaluador'],
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Registrar el borrador de evaluación de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (ctx, args) => {
        const s = await solicitudDe(String(args.solicitudId), ctx.usuario);
        const evaluacion = await deps.evaluaciones.crear({
          solicitudId: s.id,
          ...(typeof args.fechaEvaluacion === 'string' ? { fechaEvaluacion: args.fechaEvaluacion } : {}),
          resultado: args.resultado as never,
          observaciones: typeof args.observaciones === 'string' ? args.observaciones : '',
          estado: 'Borrador',
        });
        return { evaluacion };
      },
    },

    {
      nombre: 'actualizar_evaluacion',
      descripcion: 'Actualiza una evaluación en Borrador. No permite modificar una evaluación ya Completada.',
      argumentos: '{"evaluacionId": uuid, "fechaEvaluacion"?: "YYYY-MM-DD", "resultado"?: string, "observaciones"?: string}',
      esquema: z.object({
        evaluacionId: z.uuid(),
        fechaEvaluacion: z.iso.date().optional(),
        resultado: z.enum(RESULTADOS_EVALUACION).optional(),
        observaciones: z.string().trim().max(1000).optional(),
      }).strict().refine((d) => Object.keys(d).some((k) => k !== 'evaluacionId'), {
        message: 'Indica al menos un cambio',
      }),
      roles: ['admin', 'evaluador'],
      requiereConfirmacion: true,
      resumir: async (a, ctx) => {
        const e = await evaluacionDe(String(a.evaluacionId), ctx.usuario);
        return `Actualizar el borrador de evaluación de ${await nombreSolicitud(e.solicitudId, ctx.usuario)}`;
      },
      ejecutar: async (ctx, args) => {
        const actual = await evaluacionDe(String(args.evaluacionId), ctx.usuario);
        if (actual.estado === 'Completada') {
          throw new HttpError(409, 'La evaluación ya está Completada y no se puede editar desde el asistente');
        }
        const { evaluacionId, ...cambios } = args;
        const evaluacion = await deps.evaluaciones.actualizar(String(evaluacionId), cambios);
        return { evaluacion };
      },
    },

    {
      nombre: 'asignar_responsable',
      descripcion: 'Asigna o cambia el evaluador responsable de una solicitud.',
      argumentos: '{"solicitudId": uuid, "responsableId": uuid}',
      esquema: z.object({ solicitudId: z.uuid(), responsableId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => {
        const s = await solicitudDe(String(a.solicitudId), ctx.usuario);
        const r = await deps.usuarios.obtener(String(a.responsableId));
        return `Asignar a ${r?.nombre ?? 'un evaluador'} la solicitud de ${s.candidatoNombre} (${s.cargo})`;
      },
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
      descripcion: 'Acepta una postulación y crea el candidato, la solicitud y la carpeta. Devuelve la solicitud creada.',
      argumentos: '{"postulacionId": uuid, "responsableId": uuid}',
      esquema: z.object({ postulacionId: z.uuid(), responsableId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a) => `Aceptar la postulación de ${await nombrePostulacion(String(a.postulacionId))}`,
      ejecutar: async (_ctx, args) => {
        const p = await deps.postulaciones.aceptar(String(args.postulacionId), String(args.responsableId));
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
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a) => `Rechazar la postulación de ${await nombrePostulacion(String(a.postulacionId))}`,
      ejecutar: async (_ctx, args) => {
        const p = await deps.postulaciones.rechazar(
          String(args.postulacionId),
          typeof args.motivo === 'string' ? args.motivo : undefined,
        );
        return { postulacion: compactPostulacion(p) };
      },
    },

    {
      nombre: 'agendar_entrevista',
      descripcion: 'Agenda una entrevista de Teams y envía la invitación al candidato.',
      argumentos: '{"solicitudId": uuid, "fecha": "YYYY-MM-DD", "hora": "HH:mm"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        fecha: z.iso.date(),
        hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Agendar entrevista de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)} para ${String(a.fecha)} ${String(a.hora)}`,
      ejecutar: async (ctx, args) => {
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
      nombre: 'cancelar_entrevista',
      descripcion: 'Cancela la entrevista agendada de una solicitud y avisa al candidato.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Cancelar la entrevista de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (ctx, args) => {
        const s = await deps.solicitudes.cancelarEntrevista(String(args.solicitudId), ctx.usuario);
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'solicitar_datos',
      descripcion: 'Pide al candidato antecedentes adicionales por correo.',
      argumentos: '{"solicitudId": uuid, "detalle": string, "documentos"?: string[]}',
      esquema: z.object({
        solicitudId: z.uuid(),
        detalle: z.string().trim().min(10).max(1000),
        documentos: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Solicitar antecedentes a ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (ctx, args) => {
        await deps.solicitudes.solicitarInformacion(String(args.solicitudId), {
          detalle: String(args.detalle),
          documentos: (args.documentos as string[] | undefined) ?? [],
        }, ctx.usuario);
        return { ok: true, mensaje: 'Solicitud de antecedentes encolada.' };
      },
    },

    {
      nombre: 'marcar_confirmacion',
      descripcion: 'Registra la respuesta del candidato a la invitación de entrevista.',
      argumentos: '{"solicitudId": uuid, "confirmacion": "pendiente" | "confirmada" | "rechazada" | "reagendar"}',
      esquema: z.object({
        solicitudId: z.uuid(),
        confirmacion: z.enum(['pendiente', 'confirmada', 'rechazada', 'reagendar']),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Marcar la entrevista de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)} como ${String(a.confirmacion)}`,
      ejecutar: async (ctx, args) => {
        const s = await deps.solicitudes.marcarConfirmacion(
          String(args.solicitudId),
          args.confirmacion as never,
          ctx.usuario,
        );
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'enviar_correo',
      descripcion: 'Envía el correo de informe de selección de una solicitud al candidato. No sirve para rechazos ni correos libres.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Enviar el correo de informe a ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (_ctx, args) => {
        await deps.m365.enviarCorreoSolicitud(String(args.solicitudId));
        return { ok: true, mensaje: 'Correo encolado para envío.' };
      },
    },

    {
      nombre: 'generar_informe',
      descripcion: 'Genera el Excel de informe con la evaluación y las preguntas de la familia.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Generar el informe de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (_ctx, args) => {
        const d = await deps.m365.generarInforme(String(args.solicitudId));
        return { documento: { tipo: d.tipo, nombre: d.nombreOriginal, url: d.url } };
      },
    },

    {
      nombre: 'generar_informe_ia',
      descripcion: 'Analiza la transcripción con IA y genera el Excel con respuestas y citas.',
      argumentos: '{"solicitudId": uuid}',
      esquema: z.object({ solicitudId: z.uuid() }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => `Generar el informe IA de ${await nombreSolicitud(String(a.solicitudId), ctx.usuario)}`,
      ejecutar: async (_ctx, args) => {
        const d = await deps.m365.generarInformeIA(String(args.solicitudId));
        return { documento: { tipo: d.tipo, nombre: d.nombreOriginal, url: d.url } };
      },
    },

    {
      nombre: 'crear_solicitud',
      descripcion: 'Crea una solicitud de evaluación para un candidato existente. Si no indicas cargo y familia, usa los del candidato.',
      argumentos: '{"candidatoId": uuid, "cargo"?: string, "familia"?: string, "responsableId"?: uuid, "observaciones"?: string, "fechaSolicitud"?: "YYYY-MM-DD"}',
      esquema: z.object({
        candidatoId: z.uuid(),
        cargo: z.string().trim().min(2).max(120).optional(),
        familia: z.enum(FAMILIAS_CARGO).optional(),
        responsableId: z.uuid().optional(),
        observaciones: z.string().trim().max(2000).default(''),
        fechaSolicitud: z.iso.date().optional(),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a) => {
        const c = await deps.candidatos.obtener(String(a.candidatoId));
        return `Crear una solicitud de evaluación para ${c?.nombre ?? 'el candidato'}`;
      },
      ejecutar: async (ctx, args) => {
        const candidato = await deps.candidatos.obtener(String(args.candidatoId));
        if (!candidato) throw noEncontrado('Candidato');
        const s = await deps.solicitudes.crear({
          candidatoId: candidato.id,
          cargo: typeof args.cargo === 'string' ? args.cargo : candidato.cargo,
          familia: (typeof args.familia === 'string' ? args.familia : candidato.familia) as never,
          ...(typeof args.responsableId === 'string' ? { responsableId: args.responsableId } : {}),
          observaciones: typeof args.observaciones === 'string' ? args.observaciones : '',
          ...(typeof args.fechaSolicitud === 'string' ? { fechaSolicitud: args.fechaSolicitud } : {}),
        }, ctx.usuario);
        return { solicitud: compact(s) };
      },
    },

    {
      nombre: 'crear_requisicion',
      descripcion: 'Crea una requisición de cargo. Si no se indica título, usa el cargo. La jefatura solo puede crear las suyas.',
      argumentos: '{"titulo"?: string, "cargo": string, "familia": string, "plantaId"?: uuid, "headcount"?: number, "prioridad"?: "baja" | "normal" | "alta", "fechaRequerida"?: "YYYY-MM-DD", "descripcion"?: string}',
      esquema: z.object({
        titulo: z.string().trim().min(3).max(160).optional(),
        cargo: z.string().trim().min(2).max(120),
        familia: z.string().trim().min(2).max(120),
        plantaId: z.uuid().nullable().optional(),
        headcount: z.coerce.number().int().positive().max(100).default(1),
        prioridad: z.enum(['baja', 'normal', 'alta']).default('normal'),
        fechaRequerida: z.iso.date().nullable().optional(),
        descripcion: z.string().trim().max(2000).default(''),
      }).strict(),
      roles: GESTION_JEFATURA,
      requiereConfirmacion: true,
      resumir: (a) => `Crear la requisición "${String(a.titulo ?? a.cargo)}" para ${String(a.cargo)}`,
      ejecutar: async (ctx, args) => {
        const datos = {
          ...args,
          titulo: typeof args.titulo === 'string' ? args.titulo : String(args.cargo),
        };
        const r = await deps.s1.crearRequisicion(datos as never, ctx.usuario);
        return { requisicion: r };
      },
    },

    {
      nombre: 'editar_requisicion',
      descripcion: 'Edita una requisición en borrador o pendiente. Puedes cambiar solo los campos indicados; la jefatura solo edita las suyas.',
      argumentos: '{"id": uuid, "titulo"?: string, "cargo"?: string, "familia"?: string, "plantaId"?: uuid, "headcount"?: number, "prioridad"?: "baja" | "normal" | "alta", "fechaRequerida"?: "YYYY-MM-DD", "descripcion"?: string}',
      esquema: z.object({
        id: z.uuid(),
        titulo: z.string().trim().min(3).max(160).optional(),
        cargo: z.string().trim().min(2).max(120).optional(),
        familia: z.string().trim().min(2).max(120).optional(),
        plantaId: z.uuid().nullable().optional(),
        headcount: z.coerce.number().int().positive().max(100).optional(),
        prioridad: z.enum(['baja', 'normal', 'alta']).optional(),
        fechaRequerida: z.iso.date().nullable().optional(),
        descripcion: z.string().trim().max(2000).optional(),
      }).strict().refine((d) => Object.keys(d).some((k) => k !== 'id'), {
        message: 'Indica al menos un cambio',
      }),
      roles: GESTION_JEFATURA,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => {
        const r = await deps.s1.obtenerRequisicion(String(a.id), ctx.usuario);
        return `Editar la requisición "${r.titulo}"`;
      },
      ejecutar: async (ctx, args) => {
        const { id, ...cambios } = args;
        const actual = await deps.s1.obtenerRequisicion(String(id), ctx.usuario);
        const datos = {
          titulo: actual.titulo,
          cargo: actual.cargo,
          familia: actual.familia,
          plantaId: actual.plantaId,
          headcount: actual.headcount,
          prioridad: actual.prioridad,
          fechaRequerida: actual.fechaRequerida,
          descripcion: actual.descripcion,
          ...cambios,
        };
        const r = await deps.s1.actualizarRequisicion(String(id), datos as never, ctx.usuario);
        return { requisicion: r };
      },
    },

    {
      nombre: 'accion_requisicion',
      descripcion: 'Ejecuta una acción del flujo de requisiciones: enviar, aprobar, rechazar, publicar, cerrar o cancelar.',
      argumentos: '{"id": uuid, "accion": "enviar" | "aprobar" | "rechazar" | "publicar" | "cerrar" | "cancelar", "comentario"?: string}',
      esquema: z.object({
        id: z.uuid(),
        accion: z.enum(['enviar', 'aprobar', 'rechazar', 'publicar', 'cerrar', 'cancelar']),
        comentario: z.string().trim().max(500).default(''),
      }).strict(),
      roles: GESTION,
      requiereConfirmacion: true,
      resumir: async (a, ctx) => {
        const r = await deps.s1.obtenerRequisicion(String(a.id), ctx.usuario);
        return `${String(a.accion)} la requisición "${r.titulo}"`;
      },
      ejecutar: async (ctx, args) => {
        const r = await deps.s1.accion(
          String(args.id),
          String(args.accion),
          ctx.usuario,
          { comentario: String(args.comentario ?? '') },
        );
        return { requisicion: r };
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
