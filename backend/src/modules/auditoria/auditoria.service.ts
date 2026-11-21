// Servicio de auditoría: el fallo de un evento no debe romper la operación principal.
import type { NuevoEvento, RepoAuditoria } from './auditoria.repository.js';

export function crearServicioAuditoria(repo: RepoAuditoria) {
  return {
    async registrar(evento: NuevoEvento) {
      try {
        await repo.registrar(evento);
      } catch (error) {
        console.error('Auditoría:', error instanceof Error ? error.message : error);
      }
    },
    listar: (entidad: string, entidadId: string) => repo.listar(entidad, entidadId),
  };
}

export type ServicioAuditoria = ReturnType<typeof crearServicioAuditoria>;
