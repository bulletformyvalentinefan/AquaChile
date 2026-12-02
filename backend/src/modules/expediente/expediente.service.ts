// Reglas de lectura del expediente y próxima acción sugerida.
import { noEncontrado } from '../../errores.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import type { Usuario } from '../usuarios/usuarios.repository.js';
import type { RepoExpediente } from './expediente.repository.js';

export function crearServicioExpediente(repo: RepoExpediente, auditoria?: ServicioAuditoria) {
  return {
    async obtener(candidatoId: string, usuario: Usuario) {
      const expediente = await repo.obtener(candidatoId);
      if (!expediente) throw noEncontrado('Candidato');
      if (auditoria) {
        await auditoria.registrar({
          actorId: usuario.id,
          actorRol: usuario.rol,
          entidad: 'candidato',
          entidadId: candidatoId,
          accion: 'expediente_consultado',
          datos: { rol: usuario.rol },
        });
      }

      // El evaluador solo ve los procesos que tiene asignados.
      const solicitudes = usuario.rol === 'evaluador'
        ? expediente.solicitudes.filter((s) => s.responsableId === usuario.id)
        : expediente.solicitudes;
      if (usuario.rol === 'evaluador' && solicitudes.length === 0) throw noEncontrado('Candidato');
      const ids = new Set(solicitudes.map((s) => s.id));
      const evaluaciones = expediente.evaluaciones
        .filter((e) => ids.has(e.solicitudId))
        .map((e) => (usuario.rol === 'jefatura' ? { ...e, observaciones: '' } : e));
      const documentos = expediente.documentos.filter((d) => ids.has(d.solicitudId));
      const mensajes = expediente.mensajes.filter((m) => !m.solicitudId || ids.has(m.solicitudId));
      const timeline = expediente.timeline.filter(
        (e) => e.entidad === 'candidato' || (e.entidadId !== null && ids.has(e.entidadId)),
      );

      const ultima = solicitudes[0] ?? null;
      const proximaAccion = !ultima
        ? 'Crear un proceso de evaluación'
        : ultima.estado === 'Finalizada'
          ? 'Proceso cerrado'
          : !ultima.responsableId
            ? 'Asignar responsable'
            : !ultima.fechaEntrevista
              ? 'Agendar entrevista'
              : 'Registrar evaluación';

      return {
        ...expediente,
        solicitudes,
        evaluaciones,
        documentos,
        mensajes,
        timeline,
        proximaAccion,
      };
    },
  };
}

export type ServicioExpediente = ReturnType<typeof crearServicioExpediente>;
