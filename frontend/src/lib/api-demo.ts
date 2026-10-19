// Modo demo (VITE_DATA_MODE=fixtures): datos ficticios en memoria, sin
// backend. Aplica las mismas reglas que la API para que la demo no enseñe un
// flujo distinto, pero NADA se persiste: la interfaz lo indica siempre.
// Nunca se usa como respaldo silencioso del modo API (REQ-QA-07).

import type { ApiDatos } from './api-client';
import { CATEGORIAS, COMPETENCIAS_5, FAMILIAS_14, MOTIVOS_RECHAZO, RECLUTADORES_5, UBICACIONES } from './constants';
import { seedPostulaciones, seedSolicitudes } from './fixtures';
import { nuevoId } from './ids';
import { calcularMetricas, filtrarSolicitudes, generarCSV, puedeMover, validarSolicitud12 } from './logic';
import type { Documento, Evaluacion, EventoAuditoria, Notificacion, Solicitud, Usuario } from './types';

/** Error del modo demo con la misma forma que ErrorApi (code + message). */
export class ErrorDemo extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ErrorDemo';
    this.code = code;
  }
}

const hoy = () => new Date().toISOString().slice(0, 10);

export function createDemoApi(obtenerUsuario: () => Usuario | null): ApiDatos {
  let solicitudes: Solicitud[] = seedSolicitudes();
  let postulaciones = seedPostulaciones();
  const evaluaciones = new Map<string, Evaluacion>();
  const documentos = new Map<string, (Documento & { solicitudId: string; contenido: Blob })[]>();
  const eventos: EventoAuditoria[] = [];
  let notificaciones: Notificacion[] = [];
  let secuenciaEvento = 1;

  function usuario(): Usuario {
    const actual = obtenerUsuario();
    if (!actual) throw new ErrorDemo('NO_AUTENTICADO', 'Sesión no disponible.');
    return actual;
  }

  function exigir(permiso: Usuario['permisos'][number]) {
    if (!usuario().permisos.includes(permiso)) throw new ErrorDemo('SIN_PERMISOS', 'No tienes permiso para esta acción.');
  }

  function auditar(accion: string, solicitud: Solicitud | null, desde = '', hacia = '') {
    eventos.unshift({
      id: secuenciaEvento++,
      actor: usuario().nombre,
      entidad: solicitud ? 'solicitud' : 'postulacion',
      accion,
      solicitudId: solicitud?.id ?? null,
      fromEstado: desde,
      toEstado: hacia,
      createdAt: new Date().toISOString(),
    });
  }

  function buscar(id: string): Solicitud {
    const encontrada = solicitudes.find((s) => s.id === id);
    if (!encontrada) throw new ErrorDemo('NO_ENCONTRADO', 'El recurso no existe o fue eliminado.');
    return encontrada;
  }

  function guardar(siguiente: Solicitud): Solicitud {
    const nueva = { ...siguiente, version: siguiente.version + 1 };
    solicitudes = solicitudes.map((s) => (s.id === nueva.id ? nueva : s));
    return { ...nueva };
  }

  return {
    modo: 'demo',

    async me() {
      return usuario();
    },

    async listarSolicitudes(filtro) {
      const lista = filtrarSolicitudes(solicitudes, filtro);
      const pages = Math.max(1, Math.ceil(lista.length / filtro.perPage));
      const page = Math.min(Math.max(1, filtro.page), pages);
      return { items: lista.slice((page - 1) * filtro.perPage, page * filtro.perPage), total: lista.length, page, pages };
    },

    async todasLasSolicitudes() {
      return solicitudes.map((s) => ({ ...s }));
    },

    async crearSolicitud(nueva) {
      exigir('solicitud:crear');
      const error = validarSolicitud12(nueva);
      if (error) throw new ErrorDemo('VALIDACION', error);
      const fecha = hoy();
      const creada: Solicitud = {
        id: nuevoId(),
        version: 1,
        nombre: nueva.nombre.trim().toUpperCase(),
        reclutador: nueva.reclutador,
        analistaId: usuario().id,
        analista: usuario().nombre,
        evaluadorId: '',
        evaluador: '',
        origen: nueva.origen || 'EXTERNO',
        familia: nueva.familia,
        cargo: nueva.cargo.trim().toUpperCase(),
        ubicacion: nueva.ubicacion,
        requiereRef: nueva.requiereRef === 'SÍ' ? 'SÍ' : 'NO',
        ceco: nueva.ceco,
        cv: '',
        aspectos: nueva.aspectos.trim().toUpperCase(),
        referido: nueva.referido === 'SÍ' ? 'SÍ' : 'NO',
        mes: fecha.slice(0, 7),
        fechaSol: fecha,
        fechaEntrev: '',
        fechaEnvio: '',
        categoria: '',
        ajuste: '',
        estado: 'Evaluación Recibida',
      };
      const archivos = [
        ['cv', nueva.cv],
        ['descriptor', nueva.descriptor],
      ] as const;
      documentos.set(
        creada.id,
        archivos.map(([tipo, archivo]) => ({
          id: nuevoId(), tipo, nombre: archivo?.name ?? `${tipo}.pdf`, mime: archivo?.type ?? 'application/pdf',
          bytes: archivo?.size ?? 0, createdAt: new Date().toISOString(), solicitudId: creada.id, contenido: archivo ?? new Blob(),
        })),
      );
      creada.cv = documentos.get(creada.id)?.[0].id ?? '';
      solicitudes = [creada, ...solicitudes];
      auditar('crear', creada, '', 'Evaluacion_Recibida');
      return { ...creada };
    },

    async actualizarSolicitud(id, version, cambios) {
      const actual = buscar(id);
      if (actual.version !== version) throw new ErrorDemo('CONFLICTO', 'Otra persona modificó este registro. Recarga e intenta de nuevo.');
      let siguiente: Solicitud = {
        ...actual,
        ...(cambios.reclutador !== undefined && { reclutador: cambios.reclutador }),
        ...(cambios.familia !== undefined && { familia: cambios.familia }),
        ...(cambios.cargo !== undefined && { cargo: cambios.cargo.toUpperCase() }),
        ...(cambios.ubicacion !== undefined && { ubicacion: cambios.ubicacion }),
        ...(cambios.ceco !== undefined && { ceco: cambios.ceco }),
        ...(cambios.aspectos !== undefined && { aspectos: cambios.aspectos.toUpperCase() }),
        ...(cambios.fechaEntrevista !== undefined && { fechaEntrev: cambios.fechaEntrevista }),
      };
      if (cambios.evaluadorId !== undefined) {
        const evaluador = DEMO_EVALUADORES.find((e) => e.id === cambios.evaluadorId);
        if (!evaluador) throw new ErrorDemo('VALIDACION', 'No es un evaluador activo.');
        siguiente = { ...siguiente, evaluadorId: evaluador.id, evaluador: evaluador.nombre };
      }
      if (cambios.fechaEntrevista && siguiente.estado === 'Evaluación Recibida' && puedeMover(usuario().rol, siguiente.estado, 'Entrevista Agendada').ok) {
        siguiente = { ...siguiente, estado: 'Entrevista Agendada' };
      }
      auditar('editar', siguiente);
      return guardar(siguiente);
    },

    async eliminarSolicitud(id, motivo) {
      buscar(id);
      if (motivo.trim().length < 3) throw new ErrorDemo('VALIDACION', 'Indica el motivo del borrado.');
      auditar('eliminar', buscar(id));
      solicitudes = solicitudes.filter((s) => s.id !== id);
    },

    async transicionar(id, destino, version) {
      const actual = buscar(id);
      if (actual.version !== version) throw new ErrorDemo('CONFLICTO', 'Otra persona modificó este registro. Recarga e intenta de nuevo.');
      const regla = puedeMover(usuario().rol, actual.estado, destino);
      if (!regla.ok) throw new ErrorDemo('TRANSICION_INVALIDA', regla.error ?? 'Ese cambio de estado no está permitido.');
      auditar('transicion', actual, actual.estado, destino);
      return guardar({ ...actual, estado: destino });
    },

    async fetchPostulaciones() {
      return postulaciones.filter((p) => p.estado === 'PENDIENTE').map((p) => ({ ...p }));
    },

    async aceptarPostulacion(id) {
      exigir('postulacion:aceptar');
      const postulacion = postulaciones.find((p) => p.id === id);
      if (!postulacion) throw new ErrorDemo('NO_ENCONTRADO', 'La postulación no existe.');
      if (postulacion.estado !== 'PENDIENTE') throw new ErrorDemo('ESTADO_INVALIDO', 'La postulación ya fue decidida.');
      postulaciones = postulaciones.map((p) => (p.id === id ? { ...p, estado: 'ACEPTADA' } : p));
      const fecha = hoy();
      const creada: Solicitud = {
        ...seedSolicitudes()[0],
        id: nuevoId(), version: 1, nombre: postulacion.nombreCompleto.toUpperCase(), familia: postulacion.familiaCargo,
        cargo: postulacion.cargoInteres, reclutador: 'Por asignar', ubicacion: 'Por definir', ceco: '00000',
        analistaId: usuario().id, analista: usuario().nombre, aspectos: '', fechaSol: fecha, mes: fecha.slice(0, 7),
        estado: 'Evaluación Recibida', categoria: '', ajuste: '', fechaEntrev: '', fechaEnvio: '', cv: '',
      };
      solicitudes = [creada, ...solicitudes];
      auditar('aceptar', creada, 'PENDIENTE', 'ACEPTADA');
      return { ...creada };
    },

    async rechazarPostulacion(id, motivo) {
      exigir('postulacion:rechazar');
      if (!(MOTIVOS_RECHAZO as readonly string[]).includes(motivo)) throw new ErrorDemo('VALIDACION', 'Selecciona un motivo de la lista.');
      const postulacion = postulaciones.find((p) => p.id === id);
      if (!postulacion || postulacion.estado !== 'PENDIENTE') throw new ErrorDemo('ESTADO_INVALIDO', 'La postulación ya fue decidida.');
      postulaciones = postulaciones.map((p) => (p.id === id ? { ...p, estado: 'RECHAZADA', motivoRechazo: motivo } : p));
      auditar('rechazar', null, 'PENDIENTE', 'RECHAZADA');
    },

    async obtenerEvaluacion(solicitudId) {
      buscar(solicitudId);
      const evaluacion = evaluaciones.get(solicitudId);
      return evaluacion ? { ...evaluacion, competencias: [...evaluacion.competencias] } : null;
    },

    async guardarEvaluacion(solicitudId, borrador) {
      exigir('evaluacion:guardar');
      buscar(solicitudId);
      const actual = evaluaciones.get(solicitudId);
      if (actual?.estado === 'aprobada') throw new ErrorDemo('ESTADO_INVALIDO', 'El informe ya fue aprobado.');
      if (actual && borrador.updatedAt && borrador.updatedAt !== actual.updatedAt) {
        throw new ErrorDemo('CONFLICTO', 'Otra persona modificó este registro. Recarga e intenta de nuevo.');
      }
      const guardada: Evaluacion = { ...borrador, estado: 'borrador', categoria: '', updatedAt: new Date().toISOString() };
      evaluaciones.set(solicitudId, guardada);
      auditar('guardar_borrador', buscar(solicitudId));
      return { ...guardada };
    },

    async aprobarEvaluacion(solicitudId, categoria, ajuste) {
      exigir('evaluacion:aprobar');
      const solicitud = buscar(solicitudId);
      if (solicitud.estado !== 'Entrevista Realizada') throw new ErrorDemo('ESTADO_INVALIDO', 'Solo se aprueba con la entrevista realizada.');
      const evaluacion = evaluaciones.get(solicitudId);
      if (!evaluacion) throw new ErrorDemo('VALIDACION', 'Guarda el borrador del informe antes de aprobar.');
      if (!(CATEGORIAS as readonly string[]).includes(categoria)) throw new ErrorDemo('VALIDACION', 'Selecciona la categoría final.');
      if (evaluacion.competencias.length !== COMPETENCIAS_5.length || !evaluacion.sintesis || !evaluacion.fortalezas || !evaluacion.brechas || !(ajuste || evaluacion.ajuste)) {
        throw new ErrorDemo('VALIDACION', 'Completa competencias, síntesis, fortalezas, brechas y ajuste antes de aprobar.');
      }
      evaluaciones.set(solicitudId, { ...evaluacion, estado: 'aprobada', categoria, ajuste: ajuste || evaluacion.ajuste });
      auditar('aprobar', solicitud, 'Entrevista_Realizada', 'Informe_Enviado');
      return guardar({ ...solicitud, estado: 'Informe enviado', categoria, ajuste: ajuste || evaluacion.ajuste, fechaEnvio: hoy() });
    },

    async listarDocumentos(solicitudId) {
      buscar(solicitudId);
      return (documentos.get(solicitudId) ?? []).map(({ id, tipo, nombre, mime, bytes, createdAt }) => ({ id, tipo, nombre, mime, bytes, createdAt }));
    },

    async descargarDocumento(documentoId) {
      for (const lista of documentos.values()) {
        const documento = lista.find((d) => d.id === documentoId);
        if (documento) return documento.contenido;
      }
      throw new ErrorDemo('NO_ENCONTRADO', 'El documento no existe.');
    },

    async exportarCSV(filtro) {
      const filas = filtrarSolicitudes(solicitudes, filtro).map((d) => [d.id, d.nombre, d.cargo, d.familia, d.estado, d.categoria]);
      return new Blob([generarCSV([['ID', 'Candidato', 'Cargo', 'Familia', 'Estado', 'Categoría'], ...filas])], { type: 'text/csv;charset=utf-8' });
    },

    async fetchMetricas() {
      return calcularMetricas(solicitudes);
    },

    async fetchCatalogos() {
      return {
        familias: [...FAMILIAS_14],
        reclutadores: [...RECLUTADORES_5],
        ubicaciones: [...UBICACIONES],
        competencias: [...COMPETENCIAS_5],
        motivos: [...MOTIVOS_RECHAZO],
        evaluadores: DEMO_EVALUADORES.map((e) => ({ ...e })),
      };
    },

    async listarEventos() {
      exigir('auditoria:ver');
      return eventos.map((e) => ({ ...e }));
    },

    async listarNotificaciones() {
      return notificaciones.map((n) => ({ ...n }));
    },

    async leerNotificacion(id) {
      notificaciones = notificaciones.map((n) => (n.id === id ? { ...n, leida: true } : n));
    },

    async leerTodasNotificaciones() {
      notificaciones = notificaciones.map((n) => ({ ...n, leida: true }));
    },

    async enviarPostulacion(envio) {
      const id = nuevoId();
      postulaciones = [
        {
          id, nombreCompleto: envio.nombreCompleto, correoHash: '', cargoInteres: envio.cargoInteres, familiaCargo: envio.familiaCargo,
          cvRef: envio.cv.name, estado: 'PENDIENTE', motivoRechazo: '', ipHash: '', createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 15 * 86_400_000).toISOString(), decidedBy: '', decidedAt: '',
        },
        ...postulaciones,
      ];
      return { id };
    },
  };
}

/** Evaluadores ficticios del catálogo demo. */
export const DEMO_EVALUADORES = [
  { id: '00000000-0000-4000-8000-000000000802', nombre: 'Demo evaluador' },
  { id: '00000000-0000-4000-8000-000000000803', nombre: 'Eva Evaluadora (demo)' },
];
