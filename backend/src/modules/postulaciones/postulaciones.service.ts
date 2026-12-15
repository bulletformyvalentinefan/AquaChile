// Reglas de negocio de postulaciones públicas y su paso a revisión interna.
import { randomUUID } from 'node:crypto';
import type { FamiliaCargo } from '../../catalogos.js';
import { HttpError, noEncontrado } from '../../errores.js';
import type { RepoCandidatos } from '../candidatos/candidatos.repository.js';
import type { RepoSolicitudes } from '../solicitudes/solicitudes.repository.js';
import type { FiltrosPostulacion, NuevaPostulacion, Postulacion } from './postulaciones.model.js';
import type { RepoPostulaciones } from './postulaciones.repository.js';

interface Deps {
  postulaciones: RepoPostulaciones;
  candidatos: RepoCandidatos;
  solicitudes: RepoSolicitudes;
}

function codigo(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

export function crearServicioPostulaciones({ postulaciones, candidatos, solicitudes }: Deps) {
  async function obtener(id: string) {
    const postulacion = await postulaciones.obtener(id);
    if (!postulacion) throw noEncontrado('Postulación');
    return postulacion;
  }

  async function actualizar(id: string, estado: Postulacion['estado']) {
    const actualizada = await postulaciones.actualizar(id, { estado });
    if (!actualizada) throw noEncontrado('Postulación');
    return actualizada;
  }

  return {
    async crear(datos: NuevaPostulacion) {
      if (datos.website) return { codigo: codigo(randomUUID()) };
      const postulacion = await postulaciones.crear(datos);
      return { codigo: codigo(postulacion.id) };
    },

    listar: (filtros: FiltrosPostulacion) => postulaciones.listar(filtros.estado, filtros),

    aceptarLote: (familia?: string) => postulaciones.aceptarLote(familia),

    async aceptar(id: string) {
      const postulacion = await obtener(id);
      if (postulacion.estado !== 'Pendiente') {
        throw new HttpError(409, 'La postulación ya fue revisada');
      }

      let candidato = await candidatos.obtenerPorCorreo(postulacion.correo);
      if (!candidato) {
        candidato = await candidatos.crear({
          nombre: postulacion.nombre,
          correo: postulacion.correo,
          telefono: postulacion.telefono,
          cargo: postulacion.cargo,
          familia: postulacion.familia as FamiliaCargo,
        });
      }

      await solicitudes.crear({
        candidatoId: candidato.id,
        cargo: postulacion.cargo,
        familia: postulacion.familia as FamiliaCargo,
        observaciones: [
          'Postulación recibida desde el portal público.',
          postulacion.cvUrl ? `CV: ${postulacion.cvUrl}` : '',
          postulacion.mensaje ? `Mensaje: ${postulacion.mensaje}` : '',
        ].filter(Boolean).join('\n'),
      });
      return actualizar(id, 'Aceptada');
    },

    async rechazar(id: string) {
      const postulacion = await obtener(id);
      if (postulacion.estado !== 'Pendiente') {
        throw new HttpError(409, 'La postulación ya fue revisada');
      }
      return actualizar(id, 'Rechazada');
    },
  };
}

export type ServicioPostulaciones = ReturnType<typeof crearServicioPostulaciones>;
