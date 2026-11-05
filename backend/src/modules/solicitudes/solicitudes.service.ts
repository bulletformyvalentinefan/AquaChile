// Reglas de negocio de solicitudes: valida candidato, responsable y transiciones de estado.
import { ETAPAS_PLANNER, type EstadoSolicitud } from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoEvaluaciones } from '../evaluaciones/evaluaciones.repository.js';
import type { RepoUsuarios, Usuario } from '../usuarios/usuarios.repository.js';
import {
  transicionPermitida,
  type CambiosSolicitud,
  type FiltrosSolicitud,
  type MoverPlanner,
  type NuevaSolicitud,
} from './solicitudes.model.js';
import type { RepoSolicitudes } from './solicitudes.repository.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  usuarios: RepoUsuarios;
  evaluaciones: RepoEvaluaciones;
}

export function crearServicioSolicitudes({ solicitudes, candidatos, usuarios, evaluaciones }: Deps) {
  async function validarResponsable(responsableId: string | null | undefined) {
    if (!responsableId) return;
    const u = await usuarios.obtener(responsableId);
    if (!u || (u.rol !== 'evaluador' && u.rol !== 'admin')) {
      throw new HttpError(400, 'Datos inválidos', { responsableId: 'El responsable debe ser un profesional evaluador' });
    }
  }

  async function obtener(id: string) {
    const s = await solicitudes.obtener(id);
    if (!s) throw noEncontrado('Solicitud');
    return s;
  }

  return {
    listar: (filtros: FiltrosSolicitud) => solicitudes.listar(filtros),

    obtener,

    async crear(datos: NuevaSolicitud) {
      if (!(await candidatos.obtener(datos.candidatoId))) {
        throw new HttpError(400, 'Datos inválidos', { candidatoId: 'El candidato no existe' });
      }
      await validarResponsable(datos.responsableId);
      return solicitudes.crear(datos);
    },

    async actualizar(id: string, cambios: CambiosSolicitud) {
      const actual = await obtener(id);
      if (actual.estado === 'Finalizada') throw new HttpError(409, 'Una solicitud finalizada no se puede editar');
      if (actual.estado === 'En proceso' && cambios.responsableId === null) {
        throw new HttpError(409, 'Una solicitud en proceso debe conservar un responsable');
      }
      await validarResponsable(cambios.responsableId);
      const actualizada = await solicitudes.actualizar(id, cambios, actual);
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de guardar');
      return actualizada;
    },

    async cambiarEstado(id: string, estado: EstadoSolicitud) {
      const actual = await obtener(id);
      if (estado === 'Finalizada') {
        throw new HttpError(409, 'Para finalizar la solicitud, guarda su evaluación como Completada');
      }
      if (!transicionPermitida(actual.estado, estado)) {
        throw new HttpError(409, `No se puede pasar de "${actual.estado}" a "${estado}"`);
      }
      if (estado === 'En proceso' && !actual.responsableId) {
        throw new HttpError(409, 'Asigna un responsable antes de iniciar la evaluación');
      }
      // Mantiene el Planner alineado con el estado de negocio.
      const etapaPlanner = estado === 'Pendiente' ? 'Evaluación Recibida' : 'Entrevista Agendada';
      const actualizada = await solicitudes.actualizar(id, { estado, etapaPlanner }, actual);
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de cambiar el estado');
      return actualizada;
    },

    async moverPlanner(id: string, { etapa, fechaEntrevista }: MoverPlanner, usuario: Usuario) {
      const actual = await obtener(id);
      const origen = ETAPAS_PLANNER.indexOf(actual.etapaPlanner);
      const destino = ETAPAS_PLANNER.indexOf(etapa);

      if (origen === destino) {
        if (fechaEntrevista === undefined || fechaEntrevista === actual.fechaEntrevista) return actual;
        return actualizarPlanner(actual, etapa, fechaEntrevista);
      }

      if (destino < origen && usuario.rol !== 'admin') {
        throw new HttpError(409, 'Solo un administrador puede retroceder una etapa');
      }
      if (destino > origen + 1 && usuario.rol !== 'admin') {
        throw new HttpError(409, 'Avanza una etapa a la vez');
      }
      if (destino >= 1 && !actual.responsableId) {
        throw new HttpError(409, 'Asigna un responsable antes de mover la solicitud');
      }
      // Agendar o realizar la entrevista exige una fecha; el informe no.
      if ((destino === 1 || destino === 2) && !(fechaEntrevista ?? actual.fechaEntrevista)) {
        throw new HttpError(409, 'Informa la fecha de entrevista antes de agendar');
      }
      if (etapa === 'Informe enviado') {
        const existentes = await evaluaciones.listar(id);
        if (!existentes.some((e) => e.estado === 'Completada')) {
          throw new HttpError(409, 'Completa la evaluación antes de marcar el informe como enviado');
        }
      }

      return actualizarPlanner(actual, etapa, fechaEntrevista);
    },
  };

  async function actualizarPlanner(actual: Awaited<ReturnType<typeof obtener>>, etapa: MoverPlanner['etapa'], fechaEntrevista: MoverPlanner['fechaEntrevista']) {
    const estado: EstadoSolicitud =
      etapa === 'Informe enviado' ? 'Finalizada' : etapa === 'Evaluación Recibida' ? 'Pendiente' : 'En proceso';
    const actualizada = await solicitudes.actualizar(
      actual.id,
      { etapaPlanner: etapa, estado, ...(fechaEntrevista !== undefined ? { fechaEntrevista } : {}) },
      actual,
    );
    if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de moverla');
    return actualizada;
  }
}

export type ServicioSolicitudes = ReturnType<typeof crearServicioSolicitudes>;
