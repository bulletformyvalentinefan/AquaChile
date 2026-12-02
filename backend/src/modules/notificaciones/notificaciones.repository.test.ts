import { describe, expect, it, vi } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoMensajes } from './notificaciones.repository.js';

describe('repo de mensajes', () => {
  it('marca el error de entrega de Brevo y deja el motivo visible', async () => {
    const consultar = vi.fn(async () => []);
    const repo = crearRepoMensajes(consultar as unknown as Consultar);

    await repo.registrarEntrega('abc@smtp-relay.mailin.fr', 'error', {
      event: 'error',
      reason: 'Your sending platform is currently disabled.',
    });

    const [sql, params] = consultar.mock.calls[0] as unknown as [string, unknown[]];
    expect(sql).toContain("estado = case when $2 = 'error' then 'error' else estado end");
    expect(sql).toContain("coalesce($3::jsonb->0->>'reason'");
    expect(params[1]).toBe('error');
    expect(JSON.parse(String(params[2]))[0].reason).toContain('disabled');
  });
});
