// Reglas de negocio de solicitudes: valida candidato, responsable y transiciones de estado.
import type { EstadoSolicitud } from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoUsuarios } from '../usuarios/usuarios.repository.js';
import { transicionPermitida, type CambiosSolicitud, type FiltrosSolicitud, type NuevaSolicitud } from './solicitudes.model.js';
import type { RepoSolicitudes } from './solicitudes.repository.js';

interface Deps {
  solicitudes: RepoSolicitudes;
  candidatos: RepoCandidatos;
  usuarios: RepoUsuarios;
}

export function crearServicioSolicitudes({ solicitudes, candidatos, usuarios }: Deps) {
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
      const actualizada = await solicitudes.actualizar(id, { estado }, actual);
      if (!actualizada) throw new HttpError(409, 'La solicitud cambió. Recarga antes de cambiar el estado');
      return actualizada;
    },
  };
}

export type ServicioSolicitudes = ReturnType<typeof crearServicioSolicitudes>;
