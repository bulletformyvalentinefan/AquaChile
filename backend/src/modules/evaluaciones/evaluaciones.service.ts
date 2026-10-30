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
  // Al completar la evaluación, la solicitud se cierra.
  async function finalizarSolicitud(solicitudId: string) {
    const solicitud = await solicitudes.obtener(solicitudId);
    if (solicitud && solicitud.estado !== 'Finalizada') {
      await solicitudes.actualizar(solicitudId, { estado: 'Finalizada' });
    }
  }

  async function obtener(id: string) {
    const evaluacion = await evaluaciones.obtener(id);
    if (!evaluacion) throw noEncontrado('Evaluación');
    return evaluacion;
  }

  return {
    listar: (filtros: FiltrosEvaluacion) => evaluaciones.listar(filtros.solicitudId),

    obtener,

    async crear(datos: NuevaEvaluacion) {
      const solicitud = await solicitudes.obtener(datos.solicitudId);
      if (!solicitud) {
        throw new HttpError(400, 'Datos inválidos', { solicitudId: 'La solicitud no existe' });
      }
      if (solicitud.estado === 'Pendiente') {
        throw new HttpError(409, 'No se puede registrar una evaluación de una solicitud Pendiente');
      }
      const existentes = await evaluaciones.listar(datos.solicitudId);
      if (existentes.length > 0) {
        throw new HttpError(409, 'La solicitud ya tiene una evaluación registrada');
      }
      const evaluacion = await evaluaciones.crear(datos);
      if (evaluacion.estado === 'Completada') await finalizarSolicitud(evaluacion.solicitudId);
      return evaluacion;
    },

    async actualizar(id: string, cambios: CambiosEvaluacion) {
      const actual = await obtener(id);
      const evaluacion = (await evaluaciones.actualizar(id, cambios))!;
      if (evaluacion.estado === 'Completada') await finalizarSolicitud(actual.solicitudId);
      return evaluacion;
    },
  };
}

export type ServicioEvaluaciones = ReturnType<typeof crearServicioEvaluaciones>;
