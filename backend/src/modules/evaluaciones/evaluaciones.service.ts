// Reglas de negocio de evaluaciones: solicitud válida y cierre del proceso (RF09).
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { CambiosEvaluacion, FiltrosEvaluacion, NuevaEvaluacion } from './evaluaciones.model.js';
import type { RepoEvaluaciones } from './evaluaciones.repository.js';

interface Deps {
  evaluaciones: RepoEvaluaciones;
  solicitudes: RepoSolicitudes;
}

export function crearServicioEvaluaciones({ evaluaciones, solicitudes }: Deps) {
  // PostgreSQL devuelve 23505 si dos peticiones intentan crear la evaluación a la vez.
  function esDuplicado(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === '23505';
  }

  // Al completar la evaluación, la solicitud se cierra.
  async function finalizarSolicitud(solicitudId: string) {
    const solicitud = await solicitudes.obtener(solicitudId);
    // El trigger de la base ya cierra la solicitud; igual aseguramos la etapa
    // para que el Planner quede consistente si el trigger no la actualizó.
    if (solicitud && (solicitud.estado !== 'Finalizada' || solicitud.etapaPlanner !== 'Informe enviado')) {
      const actualizada = await solicitudes.actualizar(
        solicitudId,
        { estado: 'Finalizada', etapaPlanner: 'Informe enviado' },
        solicitud,
      );
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de completar la evaluación');
    }
  }

  async function obtener(id: string) {
    const evaluacion = await evaluaciones.obtener(id);
    if (!evaluacion) throw noEncontrado('Evaluación');
    return evaluacion;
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
    listar: (filtros: FiltrosEvaluacion) => evaluaciones.listar(filtros.solicitudId),

    obtener,

    async crear(datos: NuevaEvaluacion) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) {
        throw new HttpError(400, 'Datos inválidos', { solicitudId: 'La solicitud no existe' });
      }
      if (solicitud.estado !== 'En proceso') {
        throw new HttpError(409, 'Solo se puede registrar una evaluación de una solicitud En proceso');
      }
      const existentes = await evaluaciones.listar(datos.solicitudId);
      if (existentes.length > 0) {
        throw new HttpError(409, 'La solicitud ya tiene una evaluación registrada');
      }
      const evaluacion = await crearEvaluacion(datos);
      if (evaluacion.estado === 'Completada') await finalizarSolicitud(evaluacion.solicitudId);
      return evaluacion;
    },

    async actualizar(id: string, cambios: CambiosEvaluacion) {
      const actual = await obtener(id);
      if (actual.estado === 'Completada' && cambios.estado === 'Borrador') {
        throw new HttpError(409, 'Una evaluación completada no puede volver a Borrador');
      }
      const evaluacion = await evaluaciones.actualizar(id, cambios);
      if (!evaluacion) throw noEncontrado('Evaluación');
      if (evaluacion.estado === 'Completada') await finalizarSolicitud(actual.solicitudId);
      return evaluacion;
    },
  };
}

export type ServicioEvaluaciones = ReturnType<typeof crearServicioEvaluaciones>;
