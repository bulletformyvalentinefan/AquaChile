// Reglas de S1: perfiles versionados y flujo de requisiciones.
import { HttpError, noEncontrado } from '../../errores.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type {
  Decision,
  EstadoRequisicion,
  FiltrosRequisicion,
  NuevaRequisicion,
  NuevoPerfil,
  Requisicion,
} from './s1.model.js';
import type { RepoS1 } from './s1.repository.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';

const TRANSICIONES: Record<string, EstadoRequisicion[]> = {
  enviar: ['pendiente'],
  aprobar: ['aprobada'],
  rechazar: ['borrador'],
  publicar: ['publicada'],
  cerrar: ['cerrada'],
  cancelar: ['cancelada'],
};

export function crearServicioS1(repo: RepoS1, auditoria?: ServicioAuditoria) {
  // La jefatura puede leer todas las requisiciones, pero solo editar las suyas.
  async function obtenerRequisicion(id: string) {
    const requisicion = await repo.obtenerRequisicion(id);
    if (!requisicion) throw noEncontrado('Requisición');
    return requisicion;
  }

  function exigirRequisicionPropia(requisicion: Requisicion, usuario?: Usuario) {
    if (usuario?.rol === 'jefatura' && requisicion.solicitanteId !== usuario.id) {
      throw new HttpError(403, 'Solo puedes modificar tus propias requisiciones');
    }
  }

  // DTO público de una vacante: sin UUID ni nombres de personal interno.
  // Evita que `x-usuario-id` se use con IDs filtrados desde el portal público.
  function requisicionPublica(r: Requisicion) {
    return {
      id: r.id,
      codigo: r.codigo,
      titulo: r.titulo,
      plantaNombre: r.plantaNombre,
      cargo: r.cargo,
      familia: r.familia,
      headcount: r.headcount,
      prioridad: r.prioridad,
      fechaRequerida: r.fechaRequerida,
      descripcion: r.descripcion,
      ubicacion: r.ubicacion,
      modalidad: r.modalidad,
      funciones: r.funciones,
      requisitos: r.requisitos,
      beneficios: r.beneficios,
      sueldoRango: r.sueldoRango,
      fechaPublicacion: r.fechaPublicacion,
      estado: r.estado,
    };
  }

  async function cambiarEstado(requisicion: Requisicion, accion: string, motivo?: string) {
    const destino = TRANSICIONES[accion]?.[0];
    if (!destino) throw new HttpError(400, 'Acción inválida');

    const permitido: Record<EstadoRequisicion, string[]> = {
      borrador: ['enviar', 'cancelar'],
      pendiente: ['aprobar', 'rechazar', 'cancelar'],
      aprobada: ['publicar', 'cerrar', 'cancelar'],
      publicada: ['cerrar', 'cancelar'],
      cerrada: [],
      cancelada: [],
    };
    if (!permitido[requisicion.estado].includes(accion)) {
      throw new HttpError(409, `No se puede ${accion} una requisición en estado ${requisicion.estado}`);
    }
    if (accion === 'rechazar' && !motivo?.trim()) {
      throw new HttpError(400, 'Indica el motivo del rechazo');
    }
    return destino;
  }

  return {
    catalogos: () => repo.catalogos(),

    listarPerfiles: (cargoId?: string) => repo.listarPerfiles(cargoId),

    async crearPerfil(datos: NuevoPerfil, usuario?: Usuario) {
      const cargo = await repo.asegurarCargo(datos.cargo, datos.familia);
      const perfil = await repo.crearPerfil(datos, cargo.id);
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'perfil',
        entidadId: perfil.id,
        accion: 'perfil_creado',
        datos: { cargo: datos.cargo },
      });
      return perfil;
    },

    async actualizarPerfil(id: string, datos: NuevoPerfil, usuario?: Usuario) {
      const actual = await repo.obtenerPerfil(id);
      if (!actual) throw noEncontrado('Perfil');
      if (actual.estado !== 'borrador') throw new HttpError(409, 'Un perfil aprobado no se edita: crea una versión nueva');
      const actualizado = await repo.actualizarPerfil(id, datos);
      if (!actualizado) throw noEncontrado('Perfil');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'perfil',
        entidadId: id,
        accion: 'perfil_actualizado',
        datos: { cargo: datos.cargo },
      });
      return actualizado;
    },

    async aprobarPerfil(id: string, usuario: Usuario) {
      const perfil = await repo.aprobarPerfil(id, usuario.id);
      if (!perfil) throw new HttpError(409, 'El perfil no existe o ya fue aprobado');
      await auditoria?.registrar({ actorId: usuario.id, actorRol: usuario.rol, entidad: 'perfil', entidadId: id, accion: 'perfil_aprobado' });
      return perfil;
    },

    listarRequisiciones: (filtros: FiltrosRequisicion) =>
      repo.listarRequisiciones(filtros, false),
    listarPublicas: async (filtros: FiltrosRequisicion) =>
      (await repo.listarRequisiciones(filtros, true)).map(requisicionPublica),

    obtenerRequisicion,

    async obtenerPublica(id: string) {
      const requisicion = await obtenerRequisicion(id);
      if (requisicion.estado !== 'publicada') throw noEncontrado('Vacante');
      return requisicionPublica(requisicion);
    },

    async crearRequisicion(datos: NuevaRequisicion, usuario: Usuario) {
      const cargo = await repo.asegurarCargo(datos.cargo, datos.familia);
      const requisicion = await repo.crearRequisicion(datos, cargo.id, usuario.id);
      await auditoria?.registrar({ actorId: usuario.id, actorRol: usuario.rol, entidad: 'requisicion', entidadId: requisicion.id, accion: 'requisicion_creada' });
      return requisicion;
    },

    async actualizarRequisicion(id: string, datos: NuevaRequisicion, usuario?: Usuario) {
      const actual = await obtenerRequisicion(id);
      exigirRequisicionPropia(actual, usuario);
      if (!['borrador', 'pendiente'].includes(actual.estado)) {
        throw new HttpError(409, 'Solo se edita una requisición en borrador o pendiente');
      }
      const cargo = await repo.asegurarCargo(datos.cargo, datos.familia);
      const actualizada = await repo.actualizarRequisicion(id, datos, cargo.id);
      if (!actualizada) throw noEncontrado('Requisición');
      await auditoria?.registrar({
        actorId: usuario?.id ?? null,
        actorRol: usuario?.rol ?? null,
        entidad: 'requisicion',
        entidadId: id,
        accion: 'requisicion_actualizada',
        datos: { cargo: datos.cargo },
      });
      return actualizada;
    },

    async accion(id: string, accion: string, usuario: Usuario, decision?: Decision) {
      const actual = await obtenerRequisicion(id);
      exigirRequisicionPropia(actual, usuario);
      if (usuario.rol === 'jefatura' && accion !== 'enviar') {
        throw new HttpError(403, 'La jefatura solo puede enviar su requisición a revisión');
      }
      const destino = await cambiarEstado(actual, accion, decision?.comentario);
      if (accion === 'aprobar' || accion === 'rechazar') {
        await repo.registrarAprobacion(id, usuario.id, destino === 'aprobada' ? 'aprobada' : 'rechazada', decision?.comentario ?? '');
      }
      const actualizada = await repo.cambiarEstado(id, destino, accion === 'rechazar' ? decision?.comentario : null);
      if (!actualizada) throw noEncontrado('Requisición');
      await auditoria?.registrar({
        actorId: usuario.id,
        actorRol: usuario.rol,
        entidad: 'requisicion',
        entidadId: id,
        accion: `requisicion_${accion}`,
        datos: { estado: destino, comentario: decision?.comentario ?? '' },
      });
      return actualizada;
    },
  };
}

export type ServicioS1 = ReturnType<typeof crearServicioS1>;
