// Cola de sincronización M365: el worker reclama filas con FOR UPDATE SKIP LOCKED.
import type { Consultar } from '../../db.js';
import type { EntradaOutbox, OperacionOutbox } from './m365.model.js';

export interface RepoOutbox {
  encolar(aggregateId: string, operation: OperacionOutbox, payload: Record<string, unknown>): Promise<EntradaOutbox>;
  reclamar(limite: number): Promise<EntradaOutbox[]>;
  marcarOk(id: string): Promise<void>;
  marcarError(id: string, error: string): Promise<void>;
}

const COLUMNAS = `
  id,
  aggregate_type as "aggregateType",
  aggregate_id   as "aggregateId",
  operation,
  payload,
  status,
  attempts,
  next_attempt_at as "nextAttemptAt",
  last_error      as "lastError",
  created_at      as "createdAt",
  updated_at      as "updatedAt"
`;

export function crearRepoOutbox(consultar: Consultar): RepoOutbox {
  return {
    async encolar(aggregateId, operation, payload) {
      const [fila] = await consultar<EntradaOutbox>(
        `insert into public.sync_outbox (aggregate_id, operation, payload)
         values ($1, $2, $3)
         returning ${COLUMNAS}`,
        [aggregateId, operation, JSON.stringify(payload)],
      );
      return fila;
    },

    // Reclama filas pendientes de forma atómica. Una fila reclamada queda en
    // 'procesando' hasta que el worker la termina.
    // shortcut: si el worker muere a mitad, la fila queda en 'procesando';
    // agregar heartbeat/requeue cuando el worker sea un proceso separado.
    async reclamar(limite) {
      return consultar<EntradaOutbox>(
        `update public.sync_outbox
           set status = 'procesando', attempts = attempts + 1, updated_at = now()
         where id in (
           select id from public.sync_outbox
           where status = 'pendiente' and next_attempt_at <= now()
           order by created_at
           limit $1
           for update skip locked
         )
         returning ${COLUMNAS}`,
        [limite],
      );
    },

    async marcarOk(id) {
      await consultar(
        `update public.sync_outbox set status = 'ok', updated_at = now() where id = $1`,
        [id],
      );
    },

    async marcarError(id, error) {
      await consultar(
        `update public.sync_outbox
           set status = case when attempts < 5 then 'pendiente' else 'error' end,
               last_error = $2,
               next_attempt_at = now() + (least(power(2, least(attempts, 6)), 3600) * interval '1 second'),
               updated_at = now()
         where id = $1`,
        [id, error],
      );
    },
  };
}
