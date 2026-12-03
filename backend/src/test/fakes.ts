// Repositorios en memoria para testear servicios y rutas sin base de datos.
import type { Repositorios } from '../app.js';
import type { AccionAsistente, RepoAcciones } from '../modules/asistente/asistente.acciones.repository.js';
import type { Conversacion, MensajeConversacion } from '../modules/asistente/conversaciones.model.js';
import type { CambiosCandidato, Candidato } from '../modules/candidatos/candidatos.model.js';
import type { CvPublico, Documento } from '../modules/documentos/documentos.model.js';
import type { CambiosEvaluacion, Evaluacion, NuevaEvaluacion } from '../modules/evaluaciones/evaluaciones.model.js';
import type { ClienteM365, DatosWorkspaceM365, EntradaOutbox, OperacionOutbox, WorkspaceM365 } from '../modules/m365/m365.model.js';
import type { Mensaje, NuevoMensaje } from '../modules/notificaciones/notificaciones.model.js';
import type { PlantillaMensajeEditada } from '../modules/notificaciones/plantillas.model.js';
import type { NuevaPostulacion, Postulacion } from '../modules/postulaciones/postulaciones.model.js';
import type { Cargo, PerfilCargo, Requisicion } from '../modules/s1/s1.model.js';
import type { EventoAuditoria } from '../modules/auditoria/auditoria.repository.js';
import type { Aviso, PreferenciasAviso } from '../modules/avisos/avisos.model.js';
import type { AccesoCandidato, Derecho } from '../modules/portal/portal.repository.js';
import type { Solicitud } from '../modules/solicitudes/solicitudes.model.js';
import type { Usuario } from '../modules/usuarios/usuarios.repository.js';

export const EVALUADORA: Usuario = { id: '00000000-0000-4000-8000-000000000003', nombre: 'Elena Evaluadora', correo: 'evaluador@demo.cl', rol: 'evaluador' };
export const ANALISTA: Usuario = { id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Analista', correo: 'analista@demo.cl', rol: 'analista' };
export const ADMIN: Usuario = { id: '00000000-0000-4000-8000-000000000001', nombre: 'Administrador', correo: 'admin@demo.cl', rol: 'admin' };
export const JEFATURA: Usuario = { id: '00000000-0000-4000-8000-000000000005', nombre: 'Julia Jefatura', correo: 'jefatura@demo.cl', rol: 'jefatura' };

export const CANDIDATO: Candidato = {
  id: '10000000-0000-4000-8000-000000000001',
  nombre: 'Pedro Ficticio',
  correo: 'pedro@correo.test',
  telefono: '+56 9 1111 1111',
  cargo: 'Operador de planta',
  familia: 'Operativo',
  creadoEn: '2026-10-01T00:00:00Z',
  actualizadoEn: '2026-10-01T00:00:00Z',
};

// Cabecera de sesión para las peticiones autenticadas en los tests.
export function como(usuario: Usuario = ANALISTA) {
  return { 'x-usuario-id': usuario.id };
}

export function solicitud(extra: Partial<Solicitud> = {}): Solicitud {
  return {
    id: '20000000-0000-4000-8000-000000000001',
    candidatoId: CANDIDATO.id,
    candidatoNombre: CANDIDATO.nombre,
    cargo: 'Operador de planta',
    familia: 'Operativo',
    fechaSolicitud: '2026-10-01',
    estado: 'Pendiente',
    etapaPlanner: 'Evaluación Recibida',
    fechaEntrevista: null,
    horaEntrevista: null,
    reunionInicioEn: null,
    reunionFinEn: null,
    teamsMeetingId: null,
    joinWebUrl: null,
    calendarioTipo: null,
    calendarEventUrl: null,
    googleEventId: null,
    organizadorGoogleEventUrl: null,
    organizadorGoogleEventId: null,
    icsSequence: 0,
    recordatorioEnviado: false,
    confirmacion: 'pendiente',
    transcriptStatus: 'pendiente',
    transcriptText: null,
    transcriptUrl: null,
    categoria: null,
    responsableId: null,
    responsableNombre: null,
    observaciones: '',
    sharepointFolderId: null,
    sharepointFolderUrl: null,
    sharepointFolderPath: null,
    plannerTaskId: null,
    plannerEtag: null,
    informeIaEstado: 'pendiente',
    informeIaEn: null,
    resultadoProceso: null,
    motivoCierre: null,
    cerradaEn: null,
    cerradaPor: null,
    etapaDesde: '2026-10-01T00:00:00Z',
    syncEstado: 'PENDIENTE_SYNC',
    lastSyncAt: null,
    creadoEn: '2026-10-01T00:00:00Z',
    actualizadoEn: '2026-10-01T00:00:00Z',
    ...extra,
  };
}

// Documento con el texto extraído, que en producción vive en la columna texto_extraido.
type DocumentoFalso = Documento & { textoExtraido: string | null };

export function documento(extra: Partial<DocumentoFalso> = {}): DocumentoFalso {
  return {
    id: '50000000-0000-4000-8000-000000000001',
    solicitudId: '20000000-0000-4000-8000-000000000001',
    tipo: 'cv',
    nombreOriginal: 'cv.pdf',
    mime: 'application/pdf',
    bytes: 4,
    url: null,
    proveedor: 'base',
    itemId: null,
    textoExtraido: null,
    creadoEn: '2026-10-02T00:00:00Z',
    ...extra,
  };
}

export function evaluacion(extra: Partial<Evaluacion> = {}): Evaluacion {
  return {
    id: '30000000-0000-4000-8000-000000000001',
    solicitudId: '20000000-0000-4000-8000-000000000001',
    fechaEvaluacion: '2026-10-05',
    resultado: 'Recomendado',
    observaciones: '',
    competencias: [],
    estado: 'Borrador',
    creadoEn: '2026-10-05T00:00:00Z',
    actualizadoEn: '2026-10-05T00:00:00Z',
    ...extra,
  };
}

export function postulacion(extra: Partial<Postulacion> = {}): Postulacion {
  return {
    id: '40000000-0000-4000-8000-000000000001',
    nombre: 'Camila Postulante',
    correo: 'camila@correo.test',
    telefono: '+56 9 7777 7777',
    cargo: 'Operador/a de planta',
    familia: 'Operativo',
    requisicionId: null,
    requisicionTitulo: null,
    fuente: 'portal',
    campana: '',
    respuestasFiltro: {},
    filtroEstado: 'pendiente',
    consentimientoVersion: 'v1',
    motivoRechazo: null,
    mensaje: 'Me interesa trabajar en la planta.',
    cvUrl: null,
    cvNombre: null,
    estado: 'Pendiente',
    consentimientoEn: '2026-10-20T00:00:00Z',
    creadoEn: '2026-10-20T00:00:00Z',
    actualizadoEn: '2026-10-20T00:00:00Z',
    ...extra,
  };
}

// PostgreSQL devuelve 23505 al violar el unique de correo.
function errorDuplicado(): never {
  throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
}

// Elimina in-place para que los tests conserven la misma referencia de array.
function borrarDe<T>(lista: T[], predicado: (item: T) => boolean): void {
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    if (predicado(lista[i])) lista.splice(i, 1);
  }
}

export function reposEnMemoria(
  inicial: Solicitud[] = [],
): Repositorios & {
  datos: Solicitud[];
  candidatosDatos: Candidato[];
  evaluacionesDatos: Evaluacion[];
  postulacionesDatos: Postulacion[];
  documentosDatos: DocumentoFalso[];
  conversacionesDatos: Conversacion[];
  mensajesDatos: MensajeConversacion[];
  m365Datos: WorkspaceM365 | null;
  outboxDatos: EntradaOutbox[];
  eventos: EventoAuditoria[];
  avisosDatos: Aviso[];
  preferenciasAvisos: Map<string, PreferenciasAviso>;
} {
  const datos = [...inicial];
  let workspaceM365: WorkspaceM365 | null = null;
  const cvDatos = new Map<string, CvPublico>();
  const outboxDatos: EntradaOutbox[] = [];
  const mensajesCola: Mensaje[] = [];
  const plantillasDatos: PlantillaMensajeEditada[] = [];
  const avisosDatos: Aviso[] = [];
  const preferenciasAvisos = new Map<string, PreferenciasAviso>();
  const plantas = [{ id: 'a0000000-0000-4000-8000-000000000001', nombre: 'Puerto Montt' }];
  const familias = [{ id: 'b0000000-0000-4000-8000-000000000001', nombre: 'Operativo' }];
  const cargos: Cargo[] = [];
  const perfiles: PerfilCargo[] = [];
  const requisiciones: Requisicion[] = [];
  const eventos: EventoAuditoria[] = [];
  const accesos: AccesoCandidato[] = [];
  const derechos: Derecho[] = [];
  let nPerfil = 0;
  let nRequisicion = 0;
  const candidatosDatos = [CANDIDATO];
  const evaluacionesDatos: Evaluacion[] = [];
  const postulacionesDatos: Postulacion[] = [];
  const documentosDatos: DocumentoFalso[] = [];
  const conversacionesDatos: Conversacion[] = [];
  const mensajesDatos: MensajeConversacion[] = [];
  const usuarios = [ADMIN, ANALISTA, EVALUADORA, JEFATURA];
  let n = datos.length;
  let nCandidato = candidatosDatos.length;
  let nEvaluacion = evaluacionesDatos.length;
  let nPostulacion = postulacionesDatos.length;
  let nDocumento = documentosDatos.length;
  let nConversacion = conversacionesDatos.length;
  let nMensaje = mensajesDatos.length;
  let nAviso = 0;
  return {
    datos,
    candidatosDatos,
    eventos,
    evaluacionesDatos,
    postulacionesDatos,
    documentosDatos,
    conversacionesDatos,
    mensajesDatos,
    get m365Datos() {
      return workspaceM365;
    },
    outboxDatos,
    mensajesCola,
    plantas,
    familias,
    cargos,
    perfiles,
    requisiciones,
    eventos,
    accesos,
    derechos,
    candidatos: {
      listar: async (f = {}) => {
        const q = f.q?.toLowerCase();
        return candidatosDatos.filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.correo.toLowerCase().includes(q))
          .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
          .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200));
      },
      obtener: async (id) => candidatosDatos.find((c) => c.id === id) ?? null,
      obtenerPorCorreo: async (correo) => candidatosDatos.find((c) => c.correo.toLowerCase() === correo.toLowerCase()) ?? null,
      async crear(d) {
        if (candidatosDatos.some((c) => c.correo.toLowerCase() === d.correo.toLowerCase())) errorDuplicado();
        nCandidato += 1;
        const c: Candidato = {
          ...d,
          id: `10000000-0000-4000-8000-${String(nCandidato).padStart(12, '0')}`,
          creadoEn: '2026-10-02T00:00:00Z',
          actualizadoEn: '2026-10-02T00:00:00Z',
        };
        candidatosDatos.push(c);
        return c;
      },
      async actualizar(id, cambios: CambiosCandidato) {
        const i = candidatosDatos.findIndex((c) => c.id === id);
        if (i < 0) return null;
        if (cambios.correo && candidatosDatos.some((c) => c.id !== id && c.correo.toLowerCase() === cambios.correo!.toLowerCase())) {
          errorDuplicado();
        }
        candidatosDatos[i] = { ...candidatosDatos[i], ...cambios, actualizadoEn: '2026-10-02T00:00:00Z' };
        return candidatosDatos[i];
      },
      async eliminar(id) {
        const candidato = candidatosDatos.find((c) => c.id === id);
        if (!candidato) return false;
        const correo = candidato.correo.toLowerCase();
        const solicitudIds = datos.filter((s) => s.candidatoId === id).map((s) => s.id);
        const postulacionIds = postulacionesDatos
          .filter((p) => p.correo.toLowerCase() === correo)
          .map((p) => p.id);
        borrarDe(outboxDatos, (o) => o.aggregateType === 'solicitud' && solicitudIds.includes(o.aggregateId));
        borrarDe(mensajesCola, (m) =>
          m.candidatoId === id
          || (m.solicitudId ? solicitudIds.includes(m.solicitudId) : false)
          || (m.postulacionId ? postulacionIds.includes(m.postulacionId) : false));
        borrarDe(accesos, (a) => a.candidatoId === id || postulacionIds.includes(a.postulacionId));
        borrarDe(postulacionesDatos, (p) => postulacionIds.includes(p.id));
        borrarDe(evaluacionesDatos, (e) => solicitudIds.includes(e.solicitudId));
        borrarDe(documentosDatos, (d) => solicitudIds.includes(d.solicitudId));
        borrarDe(datos, (s) => solicitudIds.includes(s.id));
        borrarDe(eventos, (e) =>
          (e.entidad === 'candidato' && e.entidadId === id)
          || (e.entidad === 'solicitud' && e.entidadId != null && solicitudIds.includes(e.entidadId))
          || (e.entidad === 'postulacion' && e.entidadId != null && postulacionIds.includes(e.entidadId)));
        borrarDe(candidatosDatos, (c) => c.id === id);
        return true;
      },
    },
    dashboard: {
      async obtener(usuario) {
        const hoy = new Date().toISOString().slice(0, 10);
        const abiertas = datos.filter((s) => s.estado !== 'Finalizada');
        const estancada = (s: (typeof datos)[number]) =>
          s.estado !== 'Finalizada' && new Date(s.actualizadoEn).getTime() < Date.now() - 7 * 24 * 60 * 60 * 1000;
        const pendientes = postulacionesDatos.filter((p) => p.estado === 'Pendiente');
        const cargos = (lista: typeof postulacionesDatos) =>
          [...new Set(lista.map((p) => p.cargo))]
            .map((cargo) => ({ cargo, total: lista.filter((p) => p.cargo === cargo).length }))
            .sort((a, b) => b.total - a.total || a.cargo.localeCompare(b.cargo))
            .slice(0, 3);
        if (usuario.rol === 'evaluador') {
          const mias = datos.filter((s) => s.responsableId === usuario.id);
          const agenda = mias
            .filter((s) => s.fechaEntrevista)
            .sort((a, b) => (a.fechaEntrevista ?? '').localeCompare(b.fechaEntrevista ?? ''))
            .slice(0, 5)
            .map((s) => ({
              id: s.id,
              candidatoNombre: s.candidatoNombre,
              cargo: s.cargo,
              fecha: s.fechaEntrevista!,
              hora: s.horaEntrevista ?? '',
              confirmacion: s.confirmacion,
            }));
          return {
            alcance: 'asignado' as const,
            indicadores: {
              evaluacionesPendientes: mias.filter(
                (s) => s.estado === 'En proceso' && !evaluacionesDatos.some((e) => e.solicitudId === s.id && e.estado === 'Completada'),
              ).length,
              entrevistasHoy: mias.filter((s) => s.fechaEntrevista === hoy).length,
              confirmacionesPendientes: mias.filter((s) => s.estado !== 'Finalizada' && s.fechaEntrevista && s.confirmacion === 'pendiente').length,
              estancadas: mias.filter(estancada).length,
              agenda,
            },
          };
        }
        if (usuario.rol === 'jefatura') {
          const propias = requisiciones.filter((r) => r.solicitanteId === usuario.id);
          const ids = new Set(propias.map((r) => r.id));
          const nuevas = pendientes.filter((p) => p.requisicionId && ids.has(p.requisicionId));
          return {
            alcance: 'jefatura' as const,
            indicadores: {
              requisicionesEnRevision: propias.filter((r) => r.estado === 'borrador' || r.estado === 'pendiente').length,
              publicadas: propias.filter((r) => r.estado === 'publicada').length,
              postulacionesNuevas: nuevas.length,
              cargosNuevos: cargos(nuevas),
            },
            requisiciones: {
              total: propias.length,
              enRevision: propias.filter((r) => r.estado === 'borrador' || r.estado === 'pendiente').length,
              publicadas: propias.filter((r) => r.estado === 'publicada').length,
              cerradas: propias.filter((r) => r.estado === 'cerrada').length,
              items: propias.slice(0, 5).map((r) => ({
                id: r.id, codigo: r.codigo, titulo: r.titulo, cargo: r.cargo, estado: r.estado, creadoEn: r.creadoEn,
                postulacionesNuevas: nuevas.filter((p) => p.requisicionId === r.id).length,
              })),
            },
          };
        }
        return {
          alcance: 'global' as const,
          indicadores: {
            nuevasPostulaciones: pendientes.length,
            sinResponsable: abiertas.filter((s) => !s.responsableId).length,
            entrevistasHoy: abiertas.filter((s) => s.fechaEntrevista === hoy).length,
            estancadas: abiertas.filter(estancada).length,
          },
        };
      },
    },
    estadisticas: {
      obtener: async () => {
        const completadas = evaluacionesDatos.filter((e) => e.estado === 'Completada');
        return {
          resumen: {
            totalSolicitudes: datos.length,
            pendientes: datos.filter((s) => s.estado === 'Pendiente').length,
            enProceso: datos.filter((s) => s.estado === 'En proceso').length,
            finalizadas: datos.filter((s) => s.estado === 'Finalizada').length,
            totalCandidatos: candidatosDatos.length,
            totalDocumentos: 0,
            evaluacionesCompletadas: completadas.length,
            evaluacionesRecomendadas: completadas.filter((e) => e.resultado.startsWith('Recomendado')).length,
            diasPromedioCierre: 0,
            postulacionesPendientes: postulacionesDatos.filter((p) => p.estado === 'Pendiente').length,
            postulacionesAceptadas: postulacionesDatos.filter((p) => p.estado === 'Aceptada').length,
            postulacionesRechazadas: postulacionesDatos.filter((p) => p.estado === 'Rechazada').length,
          },
          porMes: [],
          embudo: [],
          porFamilia: [],
          porResponsable: [],
          resultados: [],
          postulaciones: [],
          cargos: [],
          documentos: [],
        };
      },
    },
    evaluaciones: {
      listar: async (solicitudId) => evaluacionesDatos.filter((e) => !solicitudId || e.solicitudId === solicitudId),
      listarPorResponsable: async (responsableId) =>
        evaluacionesDatos.filter((e) => datos.find((s) => s.id === e.solicitudId)?.responsableId === responsableId),
      obtener: async (id) => evaluacionesDatos.find((e) => e.id === id) ?? null,
      async crear(d: NuevaEvaluacion) {
        nEvaluacion += 1;
        const e = evaluacion({
          ...d,
          id: `30000000-0000-4000-8000-${String(nEvaluacion).padStart(12, '0')}`,
          fechaEvaluacion: d.fechaEvaluacion ?? '2026-10-28',
        });
        evaluacionesDatos.push(e);
        return e;
      },
      async actualizar(id, cambios: CambiosEvaluacion) {
        const i = evaluacionesDatos.findIndex((e) => e.id === id);
        if (i < 0) return null;
        evaluacionesDatos[i] = { ...evaluacionesDatos[i], ...cambios, actualizadoEn: '2026-10-28T00:00:00Z' };
        return evaluacionesDatos[i];
      },
    },
    postulaciones: {
      listar: async (estado, f = {}) => postulacionesDatos.filter((p) => !estado || p.estado === estado)
        .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
        .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200)),
      contar: async (estado) => postulacionesDatos.filter((p) => !estado || p.estado === estado).length,
      obtener: async (id) => postulacionesDatos.find((p) => p.id === id) ?? null,
      obtenerCv: async (id) => cvDatos.get(id) ?? null,
      async existe(correo: string, requisicionId?: string | null, cargo?: string) {
        const normalizar = (texto: string) =>
          texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
        return postulacionesDatos.some((p) =>
          p.correo.toLowerCase() === correo.toLowerCase()
          && (requisicionId
            ? p.requisicionId === requisicionId
            : normalizar(p.cargo) === normalizar(cargo ?? '')),
        );
      },
      async crear(d: NuevaPostulacion, cv?: CvPublico) {
        nPostulacion += 1;
        const id = `40000000-0000-4000-8000-${String(nPostulacion).padStart(12, '0')}`;
        const p = postulacion({
          id,
          nombre: d.nombre,
          correo: d.correo,
          telefono: d.telefono,
          cargo: d.cargo,
          familia: d.familia,
          requisicionId: d.requisicionId ?? null,
          fuente: d.fuente,
          campana: d.campana ?? '',
          respuestasFiltro: d.respuestasFiltro ?? {},
          filtroEstado: d.filtroEstado ?? 'pendiente',
          consentimientoVersion: d.consentimientoVersion,
          mensaje: d.mensaje,
          cvUrl: cv?.url ?? null,
          cvNombre: cv?.nombre ?? null,
        });
        if (cv) cvDatos.set(id, cv);
        postulacionesDatos.push(p);
        return p;
      },
      async actualizar(id, cambios) {
        const i = postulacionesDatos.findIndex((p) => p.id === id);
        if (i < 0 || postulacionesDatos[i].estado !== 'Pendiente') return null;
        postulacionesDatos[i] = { ...postulacionesDatos[i], ...cambios, actualizadoEn: '2026-10-28T00:00:00Z' };
        return postulacionesDatos[i];
      },
      async vincularSolicitud(id, solicitudId) {
        const i = postulacionesDatos.findIndex((p) => p.id === id);
        if (i < 0 || postulacionesDatos[i].estado !== 'Pendiente' || postulacionesDatos[i].solicitudId) return null;
        postulacionesDatos[i] = {
          ...postulacionesDatos[i],
          estado: 'Aceptada',
          solicitudId,
          actualizadoEn: '2026-10-28T00:00:00Z',
        };
        return postulacionesDatos[i];
      },
      async rechazarPorSolicitud(solicitudId, motivo) {
        for (const p of postulacionesDatos) {
          if (p.solicitudId === solicitudId && p.estado !== 'Rechazada') {
            p.estado = 'Rechazada';
            p.motivoRechazo = motivo;
            p.actualizadoEn = '2026-10-28T00:00:00Z';
          }
        }
      },
      async eliminar(id) {
        if (!postulacionesDatos.some((p) => p.id === id)) return false;
        borrarDe(accesos, (a) => a.postulacionId === id);
        borrarDe(mensajesCola, (m) => m.postulacionId === id);
        borrarDe(eventos, (e) => e.entidad === 'postulacion' && e.entidadId === id);
        borrarDe(postulacionesDatos, (p) => p.id === id);
        return true;
      },
    },
    documentos: {
      listar: async (solicitudId) =>
        documentosDatos
          .filter((d) => d.solicitudId === solicitudId)
          .map(({ textoExtraido: _texto, ...d }) => d),
      listarTextos: async (solicitudId) =>
        documentosDatos
          .filter((d) => d.solicitudId === solicitudId)
          .map((d) => ({ tipo: d.tipo, textoExtraido: d.textoExtraido })),
      obtener: async (id) => {
        const d = documentosDatos.find((x) => x.id === id) ?? null;
        if (!d) return null;
        const { textoExtraido: _texto, ...resto } = d;
        return resto;
      },
      async guardar(d) {
        const i = documentosDatos.findIndex((x) => x.solicitudId === d.solicitudId && x.tipo === d.tipo);
        if (i >= 0) {
          documentosDatos[i] = { ...documentosDatos[i], ...d };
          const { textoExtraido: _texto, ...doc } = documentosDatos[i];
          return doc;
        }
        nDocumento += 1;
        const doc = documento({
          id: `50000000-0000-4000-8000-${String(nDocumento).padStart(12, '0')}`,
          ...d,
        });
        documentosDatos.push(doc);
        const { textoExtraido: _texto, ...sinTexto } = doc;
        return sinTexto;
      },
    },
    conversaciones: {
      listar: async (usuarioId) =>
        conversacionesDatos
          .filter((c) => c.usuarioId === usuarioId && !c.archivadaEn && mensajesDatos.some((m) => m.conversacionId === c.id))
          .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn) || b.id.localeCompare(a.id))
          .map((c) => {
            const ultimo = [...mensajesDatos].reverse().find((m) => m.conversacionId === c.id);
            return { ...c, ultimoMensaje: ultimo?.texto ?? null, ultimoRol: ultimo?.rol ?? null };
          }),
      obtener: async (id, usuarioId) =>
        conversacionesDatos.find((c) => c.id === id && c.usuarioId === usuarioId && !c.archivadaEn) ?? null,
      ultimaPorContexto: async (usuarioId, tipo, contextoId) =>
        conversacionesDatos
          .filter((c) => c.usuarioId === usuarioId && c.contextoTipo === tipo && c.contextoId === contextoId && !c.archivadaEn)
          .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn) || b.id.localeCompare(a.id))[0] ?? null,
      async crear(d) {
        nConversacion += 1;
        const c: Conversacion = {
          id: `60000000-0000-4000-8000-${String(nConversacion).padStart(12, '0')}`,
          usuarioId: d.usuarioId,
          titulo: d.titulo,
          contextoTipo: d.contextoTipo,
          contextoId: d.contextoId,
          creadoEn: '2026-11-04T00:00:00Z',
          actualizadoEn: '2026-11-04T00:00:00Z',
          archivadaEn: null,
          ultimoMensaje: null,
          ultimoRol: null,
        };
        conversacionesDatos.push(c);
        return c;
      },
      async tocar(id) {
        const c = conversacionesDatos.find((x) => x.id === id);
        if (c) c.actualizadoEn = '2026-11-04T00:01:00Z';
      },
      async renombrar(id, titulo) {
        const c = conversacionesDatos.find((x) => x.id === id);
        if (c) c.titulo = titulo;
      },
      async archivar(id, usuarioId) {
        const c = conversacionesDatos.find((x) => x.id === id && x.usuarioId === usuarioId && !x.archivadaEn);
        if (!c) return false;
        c.archivadaEn = '2026-11-04T00:02:00Z';
        return true;
      },
      async eliminar(id, usuarioId) {
        const i = conversacionesDatos.findIndex((c) => c.id === id && c.usuarioId === usuarioId);
        if (i < 0) return false;
        conversacionesDatos.splice(i, 1);
        for (let j = mensajesDatos.length - 1; j >= 0; j -= 1) {
          if (mensajesDatos[j].conversacionId === id) mensajesDatos.splice(j, 1);
        }
        return true;
      },
      async actualizarContexto(id, usuarioId, tipo, contextoId) {
        const c = conversacionesDatos.find((x) => x.id === id && x.usuarioId === usuarioId && !x.archivadaEn);
        if (!c) return false;
        c.contextoTipo = tipo;
        c.contextoId = contextoId;
        return true;
      },
      mensajes: async (conversacionId) => mensajesDatos.filter((m) => m.conversacionId === conversacionId),
      async eliminarMensaje(id) {
        const i = mensajesDatos.findIndex((m) => m.id === id);
        if (i >= 0) mensajesDatos.splice(i, 1);
      },
      async agregarMensaje(d) {
        nMensaje += 1;
        const m: MensajeConversacion = {
          id: `70000000-0000-4000-8000-${String(nMensaje).padStart(12, '0')}`,
          conversacionId: d.conversacionId,
          rol: d.rol,
          texto: d.texto,
          tipo: d.tipo ?? 'texto',
          metadata: d.metadata ?? {},
          aviso: d.aviso ?? null,
          modelo: d.modelo ?? null,
          creadoEn: '2026-11-04T00:00:00Z',
        };
        mensajesDatos.push(m);
        return m;
      },
    },
    usuariosDatos: usuarios,
    usuarios: {
      listar: async (rol) => usuarios.filter((u) => !rol || u.rol === rol),
      obtener: async (id) => usuarios.find((u) => u.id === id) ?? null,
      obtenerPorCorreo: async (correo) => usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase()) ?? null,
      obtenerCredencialesPorCorreo: async (correo) => {
        const usuario = usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase());
        return usuario ? { ...usuario, passwordHash: null } : null;
      },
    },
    avisosDatos,
    preferenciasAvisos,
    avisos: {
      async crear(d) {
        if (d.clave && avisosDatos.some((a) => a.usuarioId === d.usuarioId && a.clave === d.clave)) return null;
        nAviso += 1;
        const aviso: Aviso = {
          id: `a1000000-0000-4000-8000-${String(nAviso).padStart(12, '0')}`,
          usuarioId: d.usuarioId,
          tipo: d.tipo,
          titulo: d.titulo,
          cuerpo: d.cuerpo ?? '',
          enlace: d.enlace ?? null,
          leida: false,
          clave: d.clave ?? null,
          creadoEn: '2026-11-27T00:00:00Z',
        };
        avisosDatos.push(aviso);
        return aviso;
      },
      listar: async (usuarioId, limite = 20) =>
        avisosDatos
          .filter((a) => a.usuarioId === usuarioId)
          .sort((a, b) => Number(a.leida) - Number(b.leida))
          .slice(0, limite),
      resumen: async (usuarioId) => ({
        noLeidos: avisosDatos.filter((a) => a.usuarioId === usuarioId && !a.leida).length,
        total: avisosDatos.filter((a) => a.usuarioId === usuarioId).length,
      }),
      marcarLeida: async (id, usuarioId) => {
        const aviso = avisosDatos.find((a) => a.id === id && a.usuarioId === usuarioId);
        if (!aviso) return false;
        aviso.leida = true;
        return true;
      },
      marcarTodas: async (usuarioId) => {
        let total = 0;
        for (const aviso of avisosDatos) {
          if (aviso.usuarioId === usuarioId && !aviso.leida) {
            aviso.leida = true;
            total += 1;
          }
        }
        return total;
      },
      preferencias: async (usuarioId) =>
        preferenciasAvisos.get(usuarioId) ?? { campanita: true, correo: true, correoDestino: null },
      guardarPreferencias: async (usuarioId, datos) => {
        preferenciasAvisos.set(usuarioId, datos);
        return datos;
      },
    },
    m365: {
      obtener: async () => workspaceM365,
      async guardar(datos: DatosWorkspaceM365) {
        workspaceM365 = {
          id: 1,
          nombre: datos.nombre,
          tenantDominio: datos.tenantDominio,
          siteId: datos.siteId,
          driveId: datos.driveId,
          plannerGroupId: datos.plannerGroupId ?? null,
          plannerPlanId: datos.plannerPlanId ?? null,
          organizerId: datos.organizerId ?? null,
          senderEmail: datos.senderEmail ?? null,
          deltaLink: workspaceM365?.deltaLink ?? null,
          creadoEn: workspaceM365?.creadoEn ?? '2026-11-19T00:00:00Z',
          actualizadoEn: '2026-11-19T00:00:00Z',
        };
        return workspaceM365;
      },
      async actualizarDeltaLink(link: string | null) {
        if (workspaceM365) workspaceM365 = { ...workspaceM365, deltaLink: link };
      },
    },
    outbox: {
      async encolar(aggregateId: string, operation: OperacionOutbox, payload: Record<string, unknown>) {
        const entrada: EntradaOutbox = {
          id: `80000000-0000-4000-8000-${String(outboxDatos.length + 1).padStart(12, '0')}`,
          aggregateType: 'solicitud',
          aggregateId,
          operation,
          payload,
          status: 'pendiente',
          attempts: 0,
          nextAttemptAt: '2026-11-19T00:00:00Z',
          lastError: null,
          createdAt: '2026-11-19T00:00:00Z',
          updatedAt: '2026-11-19T00:00:00Z',
        };
        outboxDatos.push(entrada);
        return entrada;
      },
      async reclamar(limite: number) {
        const tomados = outboxDatos.filter((o) => o.status === 'pendiente').slice(0, limite);
        for (const entrada of tomados) {
          entrada.status = 'procesando';
          entrada.attempts += 1;
        }
        return tomados;
      },
      async marcarOk(id: string) {
        const entrada = outboxDatos.find((o) => o.id === id);
        if (entrada) entrada.status = 'ok';
      },
      async marcarError(id: string, error: string) {
        const entrada = outboxDatos.find((o) => o.id === id);
        if (entrada) {
          entrada.status = entrada.attempts < 5 ? 'pendiente' : 'error';
          entrada.lastError = error;
        }
      },
    },
    mensajes: {
      async crear(d: NuevoMensaje) {
        if (d.clave && mensajesCola.some((m) => m.clave === d.clave)) return null;
        const mensaje: Mensaje = {
          id: `90000000-0000-4000-8000-${String(mensajesCola.length + 1).padStart(12, '0')}`,
          candidatoId: d.candidatoId ?? null,
          solicitudId: d.solicitudId ?? null,
          postulacionId: d.postulacionId ?? null,
          destinatario: d.destinatario,
          plantilla: d.plantilla,
          asunto: d.asunto,
          cuerpo: d.cuerpo,
          estado: 'pendiente',
          intentos: 0,
          proximoIntento: '2026-11-20T00:00:00Z',
          ultimoError: null,
          metadata: d.metadata ?? {},
          proveedorId: null,
          entregaEstado: null,
          entregaEn: null,
          eventos: [],
          clave: d.clave ?? null,
          creadoEn: '2026-11-20T00:00:00Z',
          enviadoEn: null,
        };
        mensajesCola.push(mensaje);
        return mensaje;
      },
      async listar(f) {
        return mensajesCola.filter((m) =>
          (!f.solicitudId || m.solicitudId === f.solicitudId) &&
          (!f.candidatoId || m.candidatoId === f.candidatoId) &&
          (!f.postulacionId || m.postulacionId === f.postulacionId) &&
          (!f.estado || m.estado === f.estado),
        );
      },
      async reservarCupo(limite: number) {
        return limite;
      },
      async reclamar(limite: number) {
        const tomados = mensajesCola.filter((m) => m.estado === 'pendiente').slice(0, limite);
        for (const mensaje of tomados) {
          mensaje.estado = 'procesando';
          mensaje.intentos += 1;
        }
        return tomados;
      },
      async marcarEnviado(id: string, proveedorId: string | null = null) {
        const mensaje = mensajesCola.find((m) => m.id === id);
        if (mensaje) {
          mensaje.estado = 'enviado';
          mensaje.enviadoEn = '2026-11-20T00:00:00Z';
          mensaje.proveedorId = proveedorId;
        }
      },
      async marcarError(id: string, error: string, reintentable: boolean) {
        const mensaje = mensajesCola.find((m) => m.id === id);
        if (mensaje) {
          mensaje.estado = reintentable && mensaje.intentos < 5 ? 'pendiente' : 'error';
          mensaje.ultimoError = error;
        }
      },
      async reintentar(id: string) {
        const mensaje = mensajesCola.find((m) => m.id === id);
        if (mensaje) {
          mensaje.estado = 'pendiente';
          mensaje.intentos = 0;
          mensaje.ultimoError = null;
        }
      },
      async enviadosHoy() {
        return mensajesCola.filter((m) => m.estado === 'enviado').length;
      },
      async bloqueado() {
        return false;
      },
      async bloquear() {},
      async registrarEntrega(proveedorId: string, estado: string, evento: Record<string, unknown>) {
        const mensaje = mensajesCola.find((m) => m.proveedorId === proveedorId);
        if (mensaje) {
          mensaje.entregaEstado = estado;
          mensaje.entregaEn = '2026-11-20T00:00:00Z';
          mensaje.eventos.push(evento);
        }
      },
      async resumen() {
        return {
          pendientes: mensajesCola.filter((m) => m.estado === 'pendiente').length,
          enviados: mensajesCola.filter((m) => m.estado === 'enviado').length,
          entregados: mensajesCola.filter((m) => m.entregaEstado === 'entregado').length,
          rebotados: mensajesCola.filter((m) => m.entregaEstado === 'rebotado').length,
          errores: mensajesCola.filter((m) => m.estado === 'error').length,
        };
      },
    },
    plantillas: {
      async listar() {
        return plantillasDatos;
      },
      async obtener(clave: string) {
        return plantillasDatos.find((p) => p.clave === clave) ?? null;
      },
      async guardar(clave: string, asunto: string, cuerpo: string, actorId: string) {
        const existente = plantillasDatos.find((p) => p.clave === clave);
        const fila: PlantillaMensajeEditada = {
          clave, asunto, cuerpo,
          actualizadoEn: '2026-11-25T00:00:00Z',
          actualizadoPor: actorId,
        };
        if (existente) Object.assign(existente, fila);
        else plantillasDatos.push(fila);
        return fila;
      },
      async eliminar(clave: string) {
        const i = plantillasDatos.findIndex((p) => p.clave === clave);
        if (i < 0) return false;
        plantillasDatos.splice(i, 1);
        return true;
      },
    },
    s1: {
      async catalogos() {
        return { plantas, familias, cargos };
      },
      async asegurarCargo(nombre: string, familia: string) {
        const existente = cargos.find((c) => c.nombre === nombre && c.familia === familia);
        if (existente) return existente;
        const cargo = { id: `c0000000-0000-4000-8000-${String(cargos.length + 1).padStart(12, '0')}`, nombre, familia };
        cargos.push(cargo);
        return cargo;
      },
      async listarPerfiles(cargoId?: string) {
        return perfiles.filter((p) => !cargoId || p.cargoId === cargoId);
      },
      async preguntasAprobadas(cargo: string, familia: string) {
        const cargoEncontrado = cargos.find((c) => c.nombre === cargo && c.familia === familia);
        return perfiles.find((p) => p.cargoId === cargoEncontrado?.id && p.estado === 'aprobado')?.preguntas ?? [];
      },
      async obtenerPerfil(id: string) {
        return perfiles.find((p) => p.id === id) ?? null;
      },
      async crearPerfil(datos, cargoId: string) {
        nPerfil += 1;
        const cargo = cargos.find((c) => c.id === cargoId)!;
        const perfil: PerfilCargo = {
          id: `d0000000-0000-4000-8000-${String(nPerfil).padStart(12, '0')}`,
          cargoId,
          cargo: cargo.nombre,
          familia: cargo.familia,
          version: perfiles.filter((p) => p.cargoId === cargoId).length + 1,
          estado: 'borrador',
          descripcion: datos.descripcion,
          competencias: datos.competencias,
          tests: datos.tests,
          preguntas: datos.preguntas,
          aprobadoPor: null,
          aprobadoEn: null,
          creadoEn: '2026-11-20T00:00:00Z',
        };
        perfiles.push(perfil);
        return perfil;
      },
      async actualizarPerfil(id: string, datos) {
        const i = perfiles.findIndex((p) => p.id === id);
        if (i < 0) return null;
        perfiles[i] = { ...perfiles[i], ...datos };
        return perfiles[i];
      },
      async aprobarPerfil(id: string, actorId: string) {
        const i = perfiles.findIndex((p) => p.id === id && p.estado === 'borrador');
        if (i < 0) return null;
        perfiles[i] = { ...perfiles[i], estado: 'aprobado', aprobadoPor: actorId, aprobadoEn: '2026-11-20T00:00:00Z' };
        return perfiles[i];
      },
      async listarRequisiciones(f, soloPublicadas = false, solicitanteId?: string) {
        return requisiciones.filter((r) =>
          (!soloPublicadas || r.estado === 'publicada') &&
          (!solicitanteId || r.solicitanteId === solicitanteId) &&
          (!f.estado || r.estado === f.estado) &&
          (!f.familia || r.familia === f.familia) &&
          (!f.q || `${r.titulo} ${r.cargo}`.toLowerCase().includes(f.q.toLowerCase())),
        );
      },
      async obtenerRequisicion(id: string) {
        return requisiciones.find((r) => r.id === id) ?? null;
      },
      async crearRequisicion(datos, cargoId: string, solicitanteId: string) {
        nRequisicion += 1;
        const cargo = cargos.find((c) => c.id === cargoId)!;
        const requisicion: Requisicion = {
          id: `e0000000-0000-4000-8000-${String(nRequisicion).padStart(12, '0')}`,
          codigo: `REQ-${nRequisicion}`,
          titulo: datos.titulo,
          plantaId: datos.plantaId ?? null,
          plantaNombre: plantas.find((p) => p.id === datos.plantaId)?.nombre ?? null,
          cargoId,
          cargo: cargo.nombre,
          familia: cargo.familia,
          headcount: datos.headcount,
          prioridad: datos.prioridad,
          fechaRequerida: datos.fechaRequerida ?? null,
          estado: 'borrador',
          solicitanteId,
          solicitanteNombre: usuarios.find((u) => u.id === solicitanteId)?.nombre ?? null,
          analistaId: datos.analistaId ?? null,
          analistaNombre: usuarios.find((u) => u.id === datos.analistaId)?.nombre ?? null,
          descripcion: datos.descripcion,
          ubicacion: datos.ubicacion ?? '',
          modalidad: datos.modalidad ?? 'presencial',
          funciones: datos.funciones ?? '',
          requisitos: datos.requisitos ?? '',
          beneficios: datos.beneficios ?? '',
          sueldoRango: datos.sueldoRango ?? '',
          fechaPublicacion: null,
          filtros: datos.filtros ?? [],
          motivoRechazo: null,
          creadoEn: '2026-11-20T00:00:00Z',
          actualizadoEn: '2026-11-20T00:00:00Z',
        };
        requisiciones.push(requisicion);
        return requisicion;
      },
      async actualizarRequisicion(id: string, datos, cargoId: string) {
        const i = requisiciones.findIndex((r) => r.id === id);
        if (i < 0) return null;
        const cargo = cargos.find((c) => c.id === cargoId)!;
        requisiciones[i] = { ...requisiciones[i], ...datos, cargoId, cargo: cargo.nombre, familia: cargo.familia };
        return requisiciones[i];
      },
      async cambiarEstado(id: string, estado, motivo = null) {
        const i = requisiciones.findIndex((r) => r.id === id);
        if (i < 0) return null;
        requisiciones[i] = {
          ...requisiciones[i],
          estado,
          motivoRechazo: motivo ?? requisiciones[i].motivoRechazo,
          fechaPublicacion: estado === 'publicada'
            ? requisiciones[i].fechaPublicacion ?? '2026-11-30T12:00:00Z'
            : requisiciones[i].fechaPublicacion,
        };
        return requisiciones[i];
      },
      async registrarAprobacion() {},
    },
    auditoria: {
      async registrar(evento) {
        eventos.push({
          id: `f0000000-0000-4000-8000-${String(eventos.length + 1).padStart(12, '0')}`,
          actorId: evento.actorId ?? null,
          actorNombre: usuarios.find((u) => u.id === evento.actorId)?.nombre ?? null,
          actorRol: evento.actorRol ?? null,
          entidad: evento.entidad,
          entidadId: evento.entidadId ?? null,
          accion: evento.accion,
          datos: evento.datos ?? {},
          creadoEn: '2026-11-20T00:00:00Z',
        });
      },
      async listar(entidad, entidadId) {
        return eventos.filter((e) => e.entidad === entidad && e.entidadId === entidadId);
      },
      async listarGlobal(filtros = {}) {
        let lista = [...eventos];
        if (filtros.actor) {
          const q = filtros.actor.toLowerCase();
          lista = lista.filter((e) => (e.actorNombre ?? '').toLowerCase().includes(q));
        }
        if (filtros.entidad) lista = lista.filter((e) => e.entidad === filtros.entidad);
        if (filtros.accion) lista = lista.filter((e) => e.accion.includes(filtros.accion!));
        const offset = filtros.offset ?? 0;
        return lista.slice(offset, offset + (filtros.limit ?? 50));
      },
    },
    expediente: {
      async obtener(candidatoId) {
        const candidato = candidatosDatos.find((c) => c.id === candidatoId);
        if (!candidato) return null;
        const solicitudes = datos.filter((s) => s.candidatoId === candidatoId);
        const ids = solicitudes.map((s) => s.id);
        return {
          candidato,
          postulaciones: postulacionesDatos.filter((p) => p.correo.toLowerCase() === candidato.correo.toLowerCase()),
          solicitudes,
          evaluaciones: evaluacionesDatos.filter((e) => ids.includes(e.solicitudId)),
          documentos: documentosDatos.filter((d) => ids.includes(d.solicitudId)),
          mensajes: mensajesCola.filter((m) => m.candidatoId === candidatoId || (m.solicitudId && ids.includes(m.solicitudId))),
          timeline: eventos.filter((e) => (e.entidad === 'candidato' && e.entidadId === candidatoId) || (e.entidad === 'solicitud' && e.entidadId && ids.includes(e.entidadId))),
        };
      },
    },
    portal: {
      async crearAcceso(postulacionId, candidatoId, tokenHash, expiraEn) {
        const acceso: AccesoCandidato = {
          id: `a1000000-0000-4000-8000-${String(accesos.length + 1).padStart(12, '0')}`,
          postulacionId,
          candidatoId,
          expiraEn: expiraEn.toISOString(),
          revocadoEn: null,
        };
        accesos.push({ ...acceso, tokenHash } as AccesoCandidato & { tokenHash: string });
        return acceso;
      },
      async obtenerAcceso(tokenHash) {
        const acceso = accesos.find((a) => (a as AccesoCandidato & { tokenHash?: string }).tokenHash === tokenHash);
        return acceso ?? null;
      },
      async obtenerPostulacion(id) {
        return postulacionesDatos.find((p) => p.id === id) ?? null;
      },
      async crearDerecho(candidatoId, postulacionId, tipo, detalle) {
        const derecho: Derecho = {
          id: `a2000000-0000-4000-8000-${String(derechos.length + 1).padStart(12, '0')}`,
          tipo,
          detalle,
          estado: 'pendiente',
          creadoEn: '2026-11-20T00:00:00Z',
        };
        derechos.push({ ...derecho, candidatoId, postulacionId } as Derecho);
        return derecho;
      },
      async listarDerechos(postulacionId) {
        return derechos.filter((d) => (d as Derecho & { postulacionId?: string }).postulacionId === postulacionId);
      },
    },
    solicitudes: {
      listar: async (f) => {
        const hoy = new Date().toISOString().slice(0, 10);
        const en7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        return datos.filter((s) =>
          (!f.estado || s.estado === f.estado) &&
          (!f.responsableId || s.responsableId === f.responsableId) &&
          (!f.entrevista || (f.entrevista === 'hoy'
            ? s.fechaEntrevista === hoy
            : Boolean(s.fechaEntrevista && s.fechaEntrevista >= hoy && s.fechaEntrevista <= en7))) &&
          (!f.confirmacion || s.confirmacion === f.confirmacion) &&
          (f.evaluacionPendiente !== 'true' || (s.estado === 'En proceso' &&
            !evaluacionesDatos.some((e) => e.solicitudId === s.id && e.estado === 'Completada'))) &&
          (!f.jefaturaId || requisiciones.some((r) =>
            r.solicitanteId === f.jefaturaId && r.cargo.trim().toLowerCase() === s.cargo.trim().toLowerCase(),
          )),
        )
          .sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud) || b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
          .slice(f.offset ?? 0, (f.offset ?? 0) + (f.limit ?? 200));
      },
      esDeJefatura: async (id, jefaturaId) => {
        const s = datos.find((x) => x.id === id);
        return Boolean(s && requisiciones.some((r) =>
          r.solicitanteId === jefaturaId && r.cargo.trim().toLowerCase() === s.cargo.trim().toLowerCase(),
        ));
      },
      obtener: async (id) => datos.find((s) => s.id === id) ?? null,
      obtenerPorMeetingId: async (teamsMeetingId: string) =>
        datos.find((s) => s.teamsMeetingId === teamsMeetingId) ?? null,
      obtenerUltimaPorCandidato: async (candidatoId) =>
        [...datos]
          .filter((s) => s.candidatoId === candidatoId)
          .sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud) || b.creadoEn.localeCompare(a.creadoEn))[0] ?? null,
      async crear(d) {
        n += 1;
        const s = solicitud({
          ...d,
          id: `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
          fechaSolicitud: d.fechaSolicitud ?? '2026-10-28',
          responsableId: d.responsableId ?? null,
          responsableNombre: usuarios.find((u) => u.id === d.responsableId)?.nombre ?? null,
        });
        datos.push(s);
        return s;
      },
      async actualizar(id, cambios, actual) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return null;
        if (datos[i].estado !== actual.estado || datos[i].responsableId !== actual.responsableId) return null;
        datos[i] = { ...datos[i], ...(cambios as Partial<Solicitud>) };
        return datos[i];
      },
      async marcarSync(id, cambios) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          ...(cambios.sharepointFolderId !== undefined ? { sharepointFolderId: cambios.sharepointFolderId } : {}),
          ...(cambios.sharepointFolderUrl !== undefined ? { sharepointFolderUrl: cambios.sharepointFolderUrl } : {}),
          ...(cambios.sharepointFolderPath !== undefined ? { sharepointFolderPath: cambios.sharepointFolderPath } : {}),
          lastSyncAt: '2026-11-19T00:00:00Z',
        };
      },
      async marcarReunion(id, reunion) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          estado: 'En proceso',
          etapaPlanner: 'Entrevista Agendada',
          fechaEntrevista: reunion.fechaEntrevista,
          horaEntrevista: reunion.horaEntrevista,
          teamsMeetingId: reunion.teamsMeetingId,
          joinWebUrl: reunion.joinWebUrl,
          calendarioTipo: 'teams',
          calendarEventUrl: null,
          googleEventId: null,
          organizadorGoogleEventUrl: null,
          organizadorGoogleEventId: null,
          transcriptStatus: 'pendiente',
          icsSequence: datos[i].icsSequence + 1,
          recordatorioEnviado: false,
          actualizadoEn: '2026-11-19T00:00:00Z',
        };
      },
      async marcarEntrevista(id, entrevista) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          estado: 'En proceso',
          etapaPlanner: 'Entrevista Agendada',
          fechaEntrevista: entrevista.fechaEntrevista,
          horaEntrevista: entrevista.horaEntrevista,
          calendarioTipo: entrevista.calendarioTipo,
          calendarEventUrl: entrevista.calendarEventUrl,
          googleEventId: entrevista.googleEventId,
          organizadorGoogleEventUrl: null,
          organizadorGoogleEventId: null,
          icsSequence: datos[i].icsSequence + 1,
          recordatorioEnviado: false,
          actualizadoEn: '2026-11-19T00:00:00Z',
        };
      },
      async cancelarEntrevista(id) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          fechaEntrevista: null,
          horaEntrevista: null,
          teamsMeetingId: null,
          joinWebUrl: null,
          calendarEventUrl: null,
          googleEventId: null,
          icsSequence: datos[i].icsSequence + 1,
          recordatorioEnviado: false,
          actualizadoEn: '2026-11-19T00:00:00Z',
        };
      },
      async marcarConfirmacion(id: string, confirmacion: Solicitud['confirmacion'], anterior: Solicitud['confirmacion']) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0 || datos[i].confirmacion !== anterior) return false;
        datos[i] = { ...datos[i], confirmacion };
        return true;
      },
      async marcarRecordatorioEnviado(id) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = { ...datos[i], recordatorioEnviado: true };
      },
      async reagendar(id, fecha, hora) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          fechaEntrevista: fecha,
          horaEntrevista: hora,
          icsSequence: datos[i].icsSequence + 1,
          recordatorioEnviado: false,
        };
      },
      async marcarReunionRealizada(id, { inicio, fin }) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0 || !['Entrevista Agendada', 'Entrevista Realizada'].includes(datos[i].etapaPlanner)) return null;
        datos[i] = {
          ...datos[i],
          etapaPlanner: 'Entrevista Realizada',
          estado: datos[i].estado === 'Finalizada' ? 'Finalizada' : 'En proceso',
          reunionInicioEn: inicio ?? datos[i].reunionInicioEn,
          reunionFinEn: fin ?? datos[i].reunionFinEn,
          actualizadoEn: '2026-11-19T00:00:00Z',
        };
        return datos[i];
      },
      async listarRecordatorios() {
        return datos
          .filter((s) => s.fechaEntrevista && s.horaEntrevista && !s.recordatorioEnviado)
          .map((s) => ({
            id: s.id,
            candidatoId: s.candidatoId,
            nombre: s.candidatoNombre,
            correo: CANDIDATO.correo,
            cargo: s.cargo,
            fecha: s.fechaEntrevista as string,
            hora: s.horaEntrevista as string,
            enlace: s.joinWebUrl ?? s.calendarEventUrl,
          }));
      },
      async marcarTranscripcion(id, transcripcion) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = {
          ...datos[i],
          transcriptStatus: transcripcion.status,
          transcriptUrl: transcripcion.url,
          ...(transcripcion.texto !== undefined ? { transcriptText: transcripcion.texto } : {}),
        };
      },
      async marcarInformeIa(id, estado) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0) return;
        datos[i] = { ...datos[i], informeIaEstado: estado, informeIaEn: estado === 'listo' ? '2026-11-21T00:00:00Z' : datos[i].informeIaEn };
      },
      async cerrar(id, datosCierre, actorId) {
        const i = datos.findIndex((s) => s.id === id);
        if (i < 0 || (datos[i].estado === 'Finalizada' && datos[i].resultadoProceso)) return null;
        datos[i] = {
          ...datos[i],
          estado: 'Finalizada',
          etapaPlanner: 'Informe enviado',
          resultadoProceso: datosCierre.resultado,
          motivoCierre: datosCierre.motivo,
          cerradaEn: '2026-11-25T00:00:00Z',
          cerradaPor: actorId,
          etapaDesde: '2026-11-25T00:00:00Z',
        };
        return datos[i];
      },
    },
  };
}

// Cliente Graph en memoria. `registro` acumula las operaciones para poder
// comprobar que el flujo tocó (o no) SharePoint.
export function clienteM365Falso(registro: string[] = []): ClienteM365 {
  return {
    async probar() { return { ok: true, comprobaciones: [] }; },
    async listarTareas() { return []; },
    async listarItems() { return []; },
    async listarReuniones() { return []; },
    async crearCarpeta(_ws: WorkspaceM365, nombre: string) {
      registro.push(`crearCarpeta:${nombre}`);
      return { id: `f-${nombre}`, webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async crearCarpetaEn(_ws: WorkspaceM365, _parentId: string | null, nombre: string) {
      registro.push(`crearCarpetaEn:${nombre}`);
      return { id: `f-${nombre}`, webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async asegurarRuta(_ws: WorkspaceM365, segmentos: string[]) {
      registro.push(`asegurarRuta:${segmentos.join('/')}`);
      return { id: 'f-1', webUrl: `https://demo.sharepoint.com/${segmentos.join('/')}` };
    },
    async moverCarpeta(_ws: WorkspaceM365, id: string, parentId: string, nombre: string) {
      registro.push(`moverCarpeta:${id}`);
      return { id, webUrl: `https://demo.sharepoint.com/${nombre}` };
    },
    async eliminarItem(_ws: WorkspaceM365, id: string) {
      registro.push(`eliminarItem:${id}`);
    },
    async moverArchivo(_ws: WorkspaceM365, id: string, parentId: string, nombre: string) {
      registro.push(`moverArchivo:${id}->${parentId}`);
      return { id, nombre, esCarpeta: false, tamano: 4, url: `https://demo.sharepoint.com/${parentId}/${nombre}`, modificado: null };
    },
    async obtenerOnlineMeetingId(_ws: WorkspaceM365, joinWebUrl: string) {
      registro.push(`obtenerOnlineMeetingId:${joinWebUrl}`);
      return 'online-1';
    },
    async actualizarReunionOnline(_ws: WorkspaceM365, meetingId: string) {
      registro.push(`actualizarReunionOnline:${meetingId}`);
    },
    async crearSuscripcion(datos: { expirationDateTime: string }) {
      registro.push('crearSuscripcion');
      return { id: 'sub-1', expirationDateTime: datos.expirationDateTime };
    },
    async renovarSuscripcion(id: string, expirationDateTime: string) {
      registro.push(`renovarSuscripcion:${id}`);
      return { id, expirationDateTime };
    },
    async eliminarSuscripcion(id: string) {
      registro.push(`eliminarSuscripcion:${id}`);
    },
    async subirArchivo(_ws: WorkspaceM365, folderId: string, nombre: string) {
      registro.push(`subirArchivo:${folderId}/${nombre}`);
      return { id: 'i-1', nombre, esCarpeta: false, tamano: 4, url: `https://demo.sharepoint.com/${folderId}/${nombre}`, modificado: '2026-11-19T00:00:00Z' };
    },
    async descargarArchivo(_ws: WorkspaceM365, itemId: string) {
      registro.push(`descargarArchivo:${itemId}`);
      return { contenido: new Uint8Array([37, 80, 68, 70]), mime: 'application/pdf' };
    },
    async listarBuckets() { return []; },
    async crearBucket() { return { id: 'b1', name: 'x' }; },
    async crearTareaPlanner() { return { id: 't1' }; },
    async moverTareaPlanner() {},
    async enviarCorreo() {},
    async crearReunion() { return { id: 'r1', joinUrl: null }; },
    async moverReunion() {},
    async eliminarReunion() {},
    async listarTranscripciones() { return []; },
    async descargarTranscripcion() { return ''; },
    async listarReportesAsistencia() { return []; },
    async obtenerUsuarioPorCorreo() { return { id: 'u-1', correo: 'demo@test', nombre: 'Demo' }; },
    async listarMiembrosGrupo() { return []; },
    async agregarMiembroGrupo() {},
    async escribirRangoExcel() {},
    async deltaDrive() { return { items: [], deltaLink: null }; },
  };
}

// Acciones del agente en memoria para probar propuestas y confirmaciones.
export function crearRepoAccionesFake(): RepoAcciones & { datos: AccionAsistente[] } {
  const datos: AccionAsistente[] = [];
  let n = 0;
  const obtener = (id: string) => datos.find((a) => a.id === id);
  return {
    datos,
    async crear(d) {
      n += 1;
      const accion: AccionAsistente = {
        id: `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
        conversacionId: d.conversacionId,
        usuarioId: d.usuarioId,
        herramienta: d.herramienta,
        argumentos: d.argumentos,
        resumen: d.resumen,
        estado: 'propuesta',
        resultado: null,
        error: null,
        claveIdempotencia: d.claveIdempotencia,
        expiraEn: d.expiraEn,
        creadoEn: '2026-11-23T00:00:00Z',
        confirmadoEn: null,
        ejecutadoEn: null,
      };
      datos.push(accion);
      return accion;
    },
    async obtener(id, usuarioId) {
      const a = obtener(id);
      return a && a.usuarioId === usuarioId ? a : null;
    },
    async reclamar(id, usuarioId) {
      const a = obtener(id);
      if (
        !a ||
        a.usuarioId !== usuarioId ||
        a.estado !== 'propuesta' ||
        a.confirmadoEn !== null ||
        new Date(a.expiraEn).getTime() <= Date.now()
      ) return null;
      a.confirmadoEn = '2026-11-23T00:01:00Z';
      return a;
    },
    async listarPendientes(conversacionId) {
      return datos.filter(
        (a) => a.conversacionId === conversacionId && a.estado === 'propuesta' && a.confirmadoEn === null,
      );
    },
    async marcarEjecutada(id, resultado) {
      const a = obtener(id);
      if (!a || a.estado !== 'propuesta') return null;
      a.estado = 'ejecutada';
      a.resultado = resultado;
      a.confirmadoEn = '2026-11-23T00:01:00Z';
      a.ejecutadoEn = '2026-11-23T00:01:00Z';
      return a;
    },
    async marcarCancelada(id) {
      const a = obtener(id);
      if (!a || a.estado !== 'propuesta' || a.confirmadoEn !== null) return null;
      a.estado = 'cancelada';
      a.confirmadoEn = '2026-11-23T00:01:00Z';
      return a;
    },
    async marcarError(id, error) {
      const a = obtener(id);
      if (!a || a.estado !== 'propuesta') return null;
      a.estado = 'error';
      a.error = error;
      return a;
    },
    async marcarExpirada(id) {
      const a = obtener(id);
      if (a && a.estado === 'propuesta') a.estado = 'expirada';
    },
  };
}
