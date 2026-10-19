// Capa de datos. Contrato documentado en backend/README.md y
// docs/REQUERIMIENTOS_MVP.md §5.
//
// El frontend NO consulta Supabase directamente: pide los datos a la API Go
// (REQ-FE-01). El backend resuelve el rol de la sesión y devuelve solo lo
// que ese rol puede ver, así que aquí no hay filtros por usuario.
//
// Dos implementaciones con la misma interfaz y separadas explícitamente:
// - createApi(cliente): la real. Un error del servidor sube a la interfaz;
//   nunca se reemplaza por datos de demostración (REQ-FE-02, REQ-QA-07).
// - createDemoApi() (api-demo.ts): datos ficticios en memoria para demos sin
//   backend, marcada como tal en la interfaz.

import type { ClienteBackend, Envoltura } from './backend';
import type {
  Ajuste,
  CambiosSolicitud,
  Catalogos,
  Categoria,
  Documento,
  EnvioPostulacion,
  EstadoFlujo,
  Evaluacion,
  EventoAuditoria,
  FiltroSolicitudes,
  Metricas,
  NuevaSolicitud,
  Notificacion,
  Pagina,
  PostulacionPublica,
  Solicitud,
  Usuario,
} from './types';

/** Operaciones de datos que consume la interfaz. */
export interface ApiDatos {
  readonly modo: 'api' | 'demo';
  me(): Promise<Usuario>;
  listarSolicitudes(filtro: FiltroSolicitudes): Promise<Pagina<Solicitud>>;
  todasLasSolicitudes(): Promise<Solicitud[]>;
  crearSolicitud(nueva: NuevaSolicitud): Promise<Solicitud>;
  actualizarSolicitud(id: string, version: number, cambios: CambiosSolicitud): Promise<Solicitud>;
  eliminarSolicitud(id: string, motivo: string): Promise<void>;
  transicionar(id: string, destino: EstadoFlujo, version: number): Promise<Solicitud>;
  fetchPostulaciones(): Promise<PostulacionPublica[]>;
  aceptarPostulacion(id: string): Promise<Solicitud>;
  rechazarPostulacion(id: string, motivo: string): Promise<void>;
  obtenerEvaluacion(solicitudId: string): Promise<Evaluacion | null>;
  guardarEvaluacion(solicitudId: string, borrador: Evaluacion): Promise<Evaluacion>;
  aprobarEvaluacion(solicitudId: string, categoria: Categoria, ajuste: Ajuste): Promise<Solicitud>;
  listarDocumentos(solicitudId: string): Promise<Documento[]>;
  descargarDocumento(documentoId: string): Promise<Blob>;
  exportarCSV(filtro: FiltroSolicitudes): Promise<Blob>;
  fetchMetricas(): Promise<Metricas>;
  fetchCatalogos(): Promise<Catalogos>;
  listarEventos(): Promise<EventoAuditoria[]>;
  listarNotificaciones(): Promise<Notificacion[]>;
  leerNotificacion(id: string): Promise<void>;
  leerTodasNotificaciones(): Promise<void>;
  enviarPostulacion(envio: EnvioPostulacion): Promise<{ id: string }>;
}

// Mapeo enum BD (Evaluacion_Recibida) ↔ etiqueta UI (ERS §4.4)
export const ESTADO_DB_A_UI: Record<string, EstadoFlujo> = {
  Evaluacion_Recibida: 'Evaluación Recibida',
  Entrevista_Agendada: 'Entrevista Agendada',
  Entrevista_Realizada: 'Entrevista Realizada',
  Informe_Enviado: 'Informe enviado',
};

export const ESTADO_UI_A_DB: Record<EstadoFlujo, string> = {
  'Evaluación Recibida': 'Evaluacion_Recibida',
  'Entrevista Agendada': 'Entrevista_Agendada',
  'Entrevista Realizada': 'Entrevista_Realizada',
  'Informe enviado': 'Informe_Enviado',
};

const CATEGORIAS_VALIDAS: Categoria[] = ['Recomendado', 'Recomendado con observaciones', 'No recomendado'];
const AJUSTES_VALIDOS: Ajuste[] = ['ALTO', 'MEDIO', 'BAJO'];
const ESTADOS_POSTULACION: PostulacionPublica['estado'][] = ['PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'EXPIRADA'];

/** Fila de solicitud tal como la devuelve la API Go. */
export interface FilaSolicitud {
  id: string;
  version?: number;
  nombre?: string;
  reclutador?: string;
  analista_id?: string | null;
  analista_nombre?: string;
  evaluador_id?: string | null;
  evaluador_nombre?: string;
  origen?: string;
  familia?: string;
  cargo?: string;
  ubicacion?: string;
  ceco?: string;
  requiere_referencias?: boolean;
  referido?: boolean;
  aspectos?: string;
  documento_ref?: string;
  estado?: string;
  fecha_solicitud?: string;
  fecha_entrevista?: string | null;
  fecha_envio?: string | null;
  categoria?: string;
  ajuste?: string;
}

/** Fila de postulación tal como la devuelve la API Go. */
interface FilaPostulacion {
  id: string;
  nombre_completo?: string;
  cargo_interes?: string;
  familia_cargo?: string;
  cv_ref?: string | null;
  estado?: string;
  motivo_rechazo?: string;
  created_at?: string;
  expires_at?: string;
  sla_vencido?: boolean;
}

interface FilaEvaluacion {
  notas?: string;
  competencias?: { competencia: string; puntaje: number }[];
  evidencia?: string;
  sintesis?: string;
  fortalezas?: string;
  brechas?: string;
  ajuste?: string;
  categoria?: string;
  estado?: string;
  updated_at?: string;
}

export function mapSolicitud(fila: FilaSolicitud): Solicitud {
  const fechaSol = String(fila.fecha_solicitud ?? '').slice(0, 10);
  return {
    id: String(fila.id),
    version: Number(fila.version ?? 1),
    nombre: String(fila.nombre ?? ''),
    reclutador: String(fila.reclutador ?? ''),
    analistaId: String(fila.analista_id ?? ''),
    analista: String(fila.analista_nombre ?? ''),
    evaluadorId: String(fila.evaluador_id ?? ''),
    evaluador: String(fila.evaluador_nombre ?? ''),
    origen: fila.origen === 'INTERNO' ? 'INTERNO' : 'EXTERNO',
    familia: String(fila.familia ?? ''),
    cargo: String(fila.cargo ?? ''),
    ubicacion: String(fila.ubicacion ?? ''),
    requiereRef: fila.requiere_referencias ? 'SÍ' : 'NO',
    ceco: String(fila.ceco ?? ''),
    cv: String(fila.documento_ref ?? ''),
    aspectos: String(fila.aspectos ?? ''),
    referido: fila.referido ? 'SÍ' : 'NO',
    mes: fechaSol.slice(0, 7),
    fechaSol,
    fechaEntrev: String(fila.fecha_entrevista ?? ''),
    fechaEnvio: String(fila.fecha_envio ?? '').slice(0, 10),
    categoria: CATEGORIAS_VALIDAS.find((c) => c === fila.categoria) ?? '',
    ajuste: AJUSTES_VALIDOS.find((a) => a === fila.ajuste) ?? '',
    estado: ESTADO_DB_A_UI[String(fila.estado)] ?? 'Evaluación Recibida',
  };
}

export function mapPostulacion(fila: FilaPostulacion): PostulacionPublica {
  return {
    id: String(fila.id),
    nombreCompleto: String(fila.nombre_completo ?? ''),
    // La API nunca devuelve los hashes de correo ni IP.
    correoHash: '',
    cargoInteres: String(fila.cargo_interes ?? ''),
    familiaCargo: String(fila.familia_cargo ?? ''),
    cvRef: fila.cv_ref ?? null,
    estado: ESTADOS_POSTULACION.find((e) => e === fila.estado) ?? 'PENDIENTE',
    motivoRechazo: String(fila.motivo_rechazo ?? ''),
    ipHash: '',
    createdAt: String(fila.created_at ?? ''),
    expiresAt: String(fila.expires_at ?? ''),
    decidedBy: '',
    decidedAt: '',
    slaVencido: Boolean(fila.sla_vencido),
  };
}

export function mapEvaluacion(fila: FilaEvaluacion): Evaluacion {
  return {
    notas: String(fila.notas ?? ''),
    competencias: Array.isArray(fila.competencias) ? fila.competencias.map((c) => ({ competencia: c.competencia, puntaje: Number(c.puntaje) })) : [],
    evidencia: String(fila.evidencia ?? ''),
    sintesis: String(fila.sintesis ?? ''),
    fortalezas: String(fila.fortalezas ?? ''),
    brechas: String(fila.brechas ?? ''),
    ajuste: AJUSTES_VALIDOS.find((a) => a === fila.ajuste) ?? '',
    categoria: CATEGORIAS_VALIDAS.find((c) => c === fila.categoria) ?? '',
    estado: fila.estado === 'aprobada' ? 'aprobada' : 'borrador',
    updatedAt: String(fila.updated_at ?? ''),
  };
}

/** Parámetros de query del filtro de la bandeja para la API. */
export function parametrosFiltro(filtro: FiltroSolicitudes) {
  return {
    q: filtro.q.trim(),
    familia: filtro.familia,
    estado: filtro.estado ? ESTADO_UI_A_DB[filtro.estado as EstadoFlujo] ?? filtro.estado : '',
    reclutador: filtro.reclutador,
    categoria: filtro.categoria === '__empty' ? '__vacia' : filtro.categoria,
    page: filtro.page,
    perPage: filtro.perPage,
  };
}

/** Cuerpo PATCH en el formato snake_case de la API. */
export function cuerpoCambios(version: number, cambios: CambiosSolicitud) {
  const cuerpo: Record<string, unknown> = { version };
  if (cambios.reclutador !== undefined) cuerpo.reclutador = cambios.reclutador;
  if (cambios.familia !== undefined) cuerpo.familia = cambios.familia;
  if (cambios.cargo !== undefined) cuerpo.cargo = cambios.cargo;
  if (cambios.ubicacion !== undefined) cuerpo.ubicacion = cambios.ubicacion;
  if (cambios.ceco !== undefined) cuerpo.ceco = cambios.ceco;
  if (cambios.aspectos !== undefined) cuerpo.aspectos = cambios.aspectos;
  if (cambios.fechaEntrevista !== undefined) cuerpo.fecha_entrevista = cambios.fechaEntrevista;
  if (cambios.evaluadorId !== undefined) cuerpo.evaluador_id = cambios.evaluadorId;
  return cuerpo;
}

/** Multipart de POST /api/solicitudes con los 12 campos y los dos archivos. */
export function formularioSolicitud(nueva: NuevaSolicitud): FormData {
  const cuerpo = new FormData();
  cuerpo.append('reclutador', nueva.reclutador);
  cuerpo.append('nombre', nueva.nombre);
  cuerpo.append('origen', nueva.origen);
  cuerpo.append('familia', nueva.familia);
  cuerpo.append('cargo', nueva.cargo);
  cuerpo.append('ubicacion', nueva.ubicacion);
  cuerpo.append('requiere_referencias', nueva.requiereRef === 'SÍ' ? 'true' : 'false');
  cuerpo.append('ceco', nueva.ceco);
  cuerpo.append('aspectos', nueva.aspectos);
  cuerpo.append('referido', nueva.referido === 'SÍ' ? 'true' : 'false');
  if (nueva.cv) cuerpo.append('cv', nueva.cv, nueva.cv.name);
  if (nueva.descriptor) cuerpo.append('descriptor', nueva.descriptor, nueva.descriptor.name);
  return cuerpo;
}

const POR_PAGINA_MAX = 100;
const PAGINAS_MAX = 20;

/** Crea la capa de datos real sobre el cliente de la API Go. */
export function createApi(cliente: ClienteBackend): ApiDatos {
  async function listarSolicitudes(filtro: FiltroSolicitudes): Promise<Pagina<Solicitud>> {
    const envoltura = await cliente.get<Envoltura<FilaSolicitud[]>>('/api/solicitudes', parametrosFiltro(filtro));
    const items = (envoltura?.data ?? []).map(mapSolicitud);
    return {
      items,
      total: envoltura?.meta?.total ?? items.length,
      page: envoltura?.meta?.page ?? filtro.page,
      pages: envoltura?.meta?.pages ?? 1,
    };
  }

  return {
    modo: 'api',

    async me() {
      const usuario = await cliente.get<Usuario>('/api/me');
      return { ...usuario, permisos: Array.isArray(usuario?.permisos) ? usuario.permisos : [] };
    },

    listarSolicitudes,

    // Planner, inicio y archivos necesitan todas las visibles: se recorren
    // las páginas del servidor con un tope explícito.
    async todasLasSolicitudes() {
      const base = { q: '', familia: '', estado: '', reclutador: '', categoria: '', perPage: POR_PAGINA_MAX };
      const primera = await listarSolicitudes({ ...base, page: 1 });
      const todas = [...primera.items];
      for (let page = 2; page <= Math.min(primera.pages, PAGINAS_MAX); page++) {
        todas.push(...(await listarSolicitudes({ ...base, page })).items);
      }
      return todas;
    },

    async crearSolicitud(nueva) {
      const respuesta = await cliente.post<Envoltura<FilaSolicitud>>('/api/solicitudes', formularioSolicitud(nueva));
      return mapSolicitud(respuesta.data);
    },

    async actualizarSolicitud(id, version, cambios) {
      const respuesta = await cliente.patch<Envoltura<FilaSolicitud>>(`/api/solicitudes/${encodeURIComponent(id)}`, cuerpoCambios(version, cambios));
      return mapSolicitud(respuesta.data);
    },

    async eliminarSolicitud(id, motivo) {
      await cliente.del(`/api/solicitudes/${encodeURIComponent(id)}`, { motivo });
    },

    async transicionar(id, destino, version) {
      const respuesta = await cliente.post<Envoltura<FilaSolicitud>>(`/api/solicitudes/${encodeURIComponent(id)}/transicion`, {
        destino: ESTADO_UI_A_DB[destino],
        version,
      });
      return mapSolicitud(respuesta.data);
    },

    async fetchPostulaciones() {
      const envoltura = await cliente.get<Envoltura<FilaPostulacion[]>>('/api/postulaciones', { estado: 'PENDIENTE', perPage: POR_PAGINA_MAX });
      return (envoltura?.data ?? []).map(mapPostulacion);
    },

    async aceptarPostulacion(id) {
      const respuesta = await cliente.post<Envoltura<FilaSolicitud>>(`/api/postulaciones/${encodeURIComponent(id)}/aceptar`);
      return mapSolicitud(respuesta.data);
    },

    async rechazarPostulacion(id, motivo) {
      await cliente.post(`/api/postulaciones/${encodeURIComponent(id)}/rechazar`, { motivo });
    },

    async obtenerEvaluacion(solicitudId) {
      const respuesta = await cliente.get<Envoltura<FilaEvaluacion | null>>(`/api/solicitudes/${encodeURIComponent(solicitudId)}/evaluacion`);
      return respuesta?.data ? mapEvaluacion(respuesta.data) : null;
    },

    async guardarEvaluacion(solicitudId, borrador) {
      const respuesta = await cliente.put<Envoltura<FilaEvaluacion>>(`/api/solicitudes/${encodeURIComponent(solicitudId)}/evaluacion`, {
        notas: borrador.notas,
        competencias: borrador.competencias,
        evidencia: borrador.evidencia,
        sintesis: borrador.sintesis,
        fortalezas: borrador.fortalezas,
        brechas: borrador.brechas,
        ajuste: borrador.ajuste,
        updated_at: borrador.updatedAt,
      });
      return mapEvaluacion(respuesta.data);
    },

    async aprobarEvaluacion(solicitudId, categoria, ajuste) {
      const respuesta = await cliente.post<Envoltura<FilaSolicitud>>(`/api/solicitudes/${encodeURIComponent(solicitudId)}/evaluacion/aprobar`, { categoria, ajuste });
      return mapSolicitud(respuesta.data);
    },

    async listarDocumentos(solicitudId) {
      const respuesta = await cliente.get<Envoltura<{ id: string; tipo: Documento['tipo']; nombre: string; mime: string; bytes: number; created_at: string }[]>>(
        `/api/solicitudes/${encodeURIComponent(solicitudId)}/documentos`,
      );
      return (respuesta?.data ?? []).map((d) => ({ id: d.id, tipo: d.tipo, nombre: d.nombre, mime: d.mime, bytes: d.bytes, createdAt: d.created_at }));
    },

    descargarDocumento: (documentoId) => cliente.descargar(`/api/documentos/${encodeURIComponent(documentoId)}/download`),

    exportarCSV(filtro) {
      const { q, familia, estado, reclutador, categoria } = parametrosFiltro(filtro);
      return cliente.descargar('/api/solicitudes/export.csv', { q, familia, estado, reclutador, categoria });
    },

    async fetchMetricas() {
      const envoltura = await cliente.get<Envoltura<Metricas>>('/api/metricas');
      if (!envoltura?.data) throw new Error('La API no devolvió métricas.');
      return envoltura.data;
    },

    async fetchCatalogos() {
      const envoltura = await cliente.get<Envoltura<Catalogos>>('/api/catalogos');
      const datos = envoltura?.data;
      return {
        familias: datos?.familias ?? [],
        reclutadores: datos?.reclutadores ?? [],
        ubicaciones: datos?.ubicaciones ?? [],
        competencias: datos?.competencias ?? [],
        motivos: datos?.motivos ?? [],
        evaluadores: datos?.evaluadores ?? [],
      };
    },

    async listarEventos() {
      const envoltura = await cliente.get<Envoltura<{ id: number; actor: string; entidad: string; accion: string; solicitud_id: string | null; from_estado: string; to_estado: string; created_at: string }[]>>(
        '/api/eventos',
        { perPage: 50 },
      );
      return (envoltura?.data ?? []).map((e) => ({
        id: e.id,
        actor: e.actor,
        entidad: e.entidad,
        accion: e.accion,
        solicitudId: e.solicitud_id,
        fromEstado: e.from_estado,
        toEstado: e.to_estado,
        createdAt: e.created_at,
      }));
    },

    async listarNotificaciones() {
      const envoltura = await cliente.get<Envoltura<{ id: string; tipo: string; texto: string; solicitud_id: string | null; leida: boolean; created_at: string }[]>>('/api/notificaciones');
      return (envoltura?.data ?? []).map((n) => ({ id: n.id, tipo: n.tipo, texto: n.texto, solicitudId: n.solicitud_id, leida: n.leida, createdAt: n.created_at }));
    },

    async leerNotificacion(id) {
      await cliente.post(`/api/notificaciones/${encodeURIComponent(id)}/leer`);
    },

    async leerTodasNotificaciones() {
      await cliente.post('/api/notificaciones/leer-todas');
    },

    async enviarPostulacion(envio) {
      const cuerpo = new FormData();
      cuerpo.append('nombre_completo', envio.nombreCompleto);
      cuerpo.append('correo', envio.correo);
      cuerpo.append('cargo_interes', envio.cargoInteres);
      cuerpo.append('familia_cargo', envio.familiaCargo);
      cuerpo.append('consentimiento', envio.consentimiento ? 'true' : 'false');
      cuerpo.append('cv', envio.cv, envio.cv.name);
      const respuesta = await cliente.post<{ id?: string }>('/api/public/postulaciones', cuerpo, {
        cabeceras: { 'Idempotency-Key': envio.idempotencyKey },
      });
      // Sin id confirmado no hay recepción: no se anuncia éxito (DEV-03).
      if (!respuesta?.id) throw new Error('El servidor no confirmó la postulación.');
      return { id: respuesta.id };
    },
  };
}
