// Reglas de lectura del expediente y próxima acción sugerida.
import { noEncontrado } from '../../errores.js';
import type { Rol } from '../../catalogos.js';
import type { ServicioAuditoria } from '../auditoria/auditoria.service.js';
import type { RepoExpediente } from './expediente.repository.js';

export function crearServicioExpediente(repo: RepoExpediente, auditoria?: ServicioAuditoria) {
  return {
    async obtener(candidatoId: string, rol: Rol) {
      const expediente = await repo.obtener(candidatoId);
      if (!expediente) throw noEncontrado('Candidato');
      if (auditoria) {
        await auditoria.registrar({ entidad: 'candidato', entidadId: candidatoId, accion: 'expediente_consultado', datos: { rol } });
      }
      const ultima = expediente.solicitudes[0] ?? null;
      const proximaAccion = !ultima
        ? 'Crear un proceso de evaluación'
        : ultima.estado === 'Finalizada'
          ? 'Proceso cerrado'
          : !ultima.responsableId
            ? 'Asignar responsable'
            : !ultima.fechaEntrevista
              ? 'Agendar entrevista'
              : 'Registrar evaluación';

      if (rol === 'jefatura') {
        return { ...expediente, mensajes: [], timeline: [], proximaAccion };
      }
      return { ...expediente, proximaAccion };
    },
  };
}

export type ServicioExpediente = ReturnType<typeof crearServicioExpediente>;
