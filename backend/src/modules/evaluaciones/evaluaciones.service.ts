// Reglas de negocio de evaluaciones: solicitud válida y cierre del proceso (RF09).
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { ServicioNotificaciones } from '../notificaciones/notificaciones.service.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { Solicitud } from '../solicitudes/solicitudes.model.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { CambiosEvaluacion, Evaluacion, FiltrosEvaluacion, NuevaEvaluacion } from './evaluaciones.model.js';
import type { RepoEvaluaciones } from './evaluaciones.repository.js';

interface Deps {
  evaluaciones: RepoEvaluaciones;
  solicitudes: RepoSolicitudes;
  candidatos?: RepoCandidatos;
  notificaciones?: ServicioNotificaciones;
  auditoria?: ServicioAuditoria;
}

export function crearServicioEvaluaciones({ evaluaciones, solicitudes, candidatos, notificaciones, auditoria }: Deps) {
  // PostgreSQL devuelve 23505 si dos peticiones intentan crear la evaluación a la vez.
  function esDuplicado(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === '23505';
  }

  // Completar la evaluación no cierra el proceso: deja la solicitud en
  // Entrevista Realizada. El cierre ocurre al moverla a Informe enviado, paso
  // que envía el correo del informe.
  async function finalizarSolicitud(solicitudId: string) {
    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud || solicitud.estado === 'Finalizada') return;
    if (solicitud.estado !== 'En proceso' || solicitud.etapaPlanner !== 'Entrevista Realizada') {
      const actualizada = await solicitudes.actualizar(
        solicitudId,
        { estado: 'En proceso', etapaPlanner: 'Entrevista Realizada' },
        solicitud,
      );
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de completar la evaluación');
    }
  }

  async function leerEvaluacion(id: string) {
    const evaluacion = await evaluaciones.obtener(id);
    if (!evaluacion) throw noEncontrado('Evaluación');
    return evaluacion;
  }

  // El evaluador solo opera sobre sus solicitudes asignadas; admin/analista
  // global; jefatura lee sin observaciones psicolaborales.
  async function exigirAcceso(usuario: Usuario | undefined, solicitud: Solicitud | null): Promise<void> {
    if (!solicitud) throw noEncontrado('Solicitud');
    if (usuario?.rol === 'evaluador' && solicitud.responsableId !== usuario.id) throw noEncontrado('Evaluación');
  }

  function sinObservaciones(evaluacion: Evaluacion, usuario?: Usuario): Evaluacion {
    return usuario?.rol === 'jefatura' ? { ...evaluacion, observaciones: '' } : evaluacion;
  }

  async function notificarCompletada(solicitudId: string) {
    if (!notificaciones || !candidatos) return;
    const solicitud = await solicitudes.obtener(solicitudId);
    if (!solicitud) return;
    const candidato = await candidatos.obtener(solicitud.candidatoId);
    if (!candidato) return;
    await notificaciones.encolar({
      plantilla: 'evaluacion_completada',
      destinatario: candidato.correo,
      candidatoId: candidato.id,
      solicitudId,
      datos: { nombre: candidato.nombre, cargo: solicitud.cargo },
    });
  }

  async function crearEvaluacion(datos: NuevaEvaluacion) {
    try {
      return await evaluaciones.crear(datos);
    } catch (error) {
      if (esDuplicado(error)) throw new HttpError(409, 'La solicitud ya tiene una evaluación registrada');
      throw error;
    }
  }

  return {
    async listar(filtros: FiltrosEvaluacion, usuario?: Usuario) {
      if (filtros.solicitudId) {
        const solicitud = await solicitudes.obtener(filtros.solicitudId);
        await exigirAcceso(usuario, solicitud);
        return (await evaluaciones.listar(filtros.solicitudId)).map((e) => sinObservaciones(e, usuario));
      }
      if (usuario?.rol === 'evaluador') {
        return (await evaluaciones.listarPorResponsable(usuario.id)).map((e) => sinObservaciones(e, usuario));
      }
      return (await evaluaciones.listar()).map((e) => sinObservaciones(e, usuario));
    },

    async obtener(id: string, usuario?: Usuario) {
      const evaluacion = await leerEvaluacion(id);
      await exigirAcceso(usuario, await solicitudes.obtener(evaluacion.solicitudId));
      return sinObservaciones(evaluacion, usuario);
    },

    async crear(datos: NuevaEvaluacion, usuario?: Usuario) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) {
        throw new HttpError(400, 'Datos inválidos', { solicitudId: 'La solicitud no existe' });
      }
      await exigirAcceso(usuario, solicitud);
      if (solicitud.estado !== 'En proceso') {
        throw new HttpError(409, 'Solo se puede registrar una evaluación de una solicitud En proceso');
      }
      const existentes = await evaluaciones.listar(datos.solicitudId);
      if (existentes.length > 0) {
        throw new HttpError(409, 'La solicitud ya tiene una evaluación registrada');
      }
      const evaluacion = await crearEvaluacion(datos);
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'evaluacion',
        entidadId: evaluacion.id,
        accion: 'evaluacion_creada',
        datos: { solicitudId: evaluacion.solicitudId, estado: evaluacion.estado },
      });
      if (evaluacion.estado === 'Completada') {
        await finalizarSolicitud(evaluacion.solicitudId);
        await notificarCompletada(evaluacion.solicitudId);
      }
      return evaluacion;
    },

    async actualizar(id: string, cambios: CambiosEvaluacion, usuario?: Usuario) {
      const actual = await leerEvaluacion(id);
      await exigirAcceso(usuario, await solicitudes.obtener(actual.solicitudId));
      if (actual.estado === 'Completada' && cambios.estado === 'Borrador') {
        throw new HttpError(409, 'Una evaluación completada no puede volver a Borrador');
      }
      // No reenviar un estado idéntico: el trigger de la base reaplica el estado
      // de la solicitud cuando la columna aparece en el UPDATE.
      const cambiosFinales = { ...cambios };
      if (cambiosFinales.estado !== undefined && cambiosFinales.estado === actual.estado) {
        delete cambiosFinales.estado;
      }
      const evaluacion = Object.keys(cambiosFinales).length
        ? await evaluaciones.actualizar(id, cambiosFinales)
        : actual;
      if (!evaluacion) throw noEncontrado('Evaluación');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'evaluacion',
        entidadId: id,
        accion: 'evaluacion_actualizada',
        datos: { estado: evaluacion.estado },
      });
      if (evaluacion.estado === 'Completada') {
        await finalizarSolicitud(actual.solicitudId);
        if (actual.estado !== 'Completada') await notificarCompletada(actual.solicitudId);
      }
      return sinObservaciones(evaluacion, usuario);
    },
  };
}

export type ServicioEvaluaciones = ReturnType<typeof crearServicioEvaluaciones>;
