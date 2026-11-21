// Servicio del portal del candidato: token, estado y derechos.
import { createHash, randomBytes } from 'node:crypto';
import { noEncontrado } from '../../errores.js';
import type { RepoPortal } from './portal.repository.js';

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const DIAS_VALIDEZ = 7;

export function crearServicioPortal(repo: RepoPortal) {
  async function accesoPorToken(token: string) {
    const acceso = token ? await repo.obtenerAcceso(hash(token)) : null;
    if (!acceso) throw noEncontrado('Acceso');
    const postulacion = await repo.obtenerPostulacion(acceso.postulacionId);
    if (!postulacion) throw noEncontrado('Postulación');
    return { acceso, postulacion };
  }

  return {
    async crearAcceso(postulacionId: string) {
      const postulacion = await repo.obtenerPostulacion(postulacionId);
      if (!postulacion) throw noEncontrado('Postulación');
      const token = randomBytes(32).toString('base64url');
      const expiraEn = new Date(Date.now() + DIAS_VALIDEZ * 24 * 60 * 60 * 1000);
      const acceso = await repo.crearAcceso(postulacionId, null, hash(token), expiraEn);
      return { token, expiraEn: acceso.expiraEn };
    },

    async miPostulacion(token: string) {
      const { postulacion } = await accesoPorToken(token);
      return {
        postulacion: {
          id: postulacion.id,
          nombre: postulacion.nombre,
          cargo: postulacion.cargo,
          familia: postulacion.familia,
          estado: postulacion.estado,
          motivoRechazo: postulacion.motivoRechazo,
          requisicionTitulo: postulacion.requisicionTitulo,
          creadoEn: postulacion.creadoEn,
        },
        derechos: await repo.listarDerechos(postulacion.id),
      };
    },

    async pedirDerecho(token: string, tipo: 'acceso' | 'rectificacion' | 'supresion', detalle: string) {
      const { acceso, postulacion } = await accesoPorToken(token);
      return repo.crearDerecho(acceso.candidatoId, postulacion.id, tipo, detalle);
    },
  };
}

export type ServicioPortal = ReturnType<typeof crearServicioPortal>;
