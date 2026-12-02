import { describe, expect, it, vi } from 'vitest';
import { verificarTurnstile } from './turnstile.js';

describe('Turnstile', () => {
  it('se omite si no hay secret configurado', async () => {
    expect(await verificarTurnstile(undefined, '')).toBe(true);
  });

  it('rechaza si falta el token cuando hay secret', async () => {
    expect(await verificarTurnstile('', 'secreto')).toBe(false);
  });

  it('acepta solo cuando Cloudflare responde success', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
    expect(await verificarTurnstile('token', 'secreto', ok)).toBe(true);

    const malo = vi.fn(async () => new Response(JSON.stringify({ success: false }), { status: 200 }));
    expect(await verificarTurnstile('token', 'secreto', malo)).toBe(false);
  });

  it('rechaza si Cloudflare falla o no responde', async () => {
    const error = vi.fn(async () => { throw new Error('sin red'); });
    expect(await verificarTurnstile('token', 'secreto', error)).toBe(false);
    const httpError = vi.fn(async () => new Response('', { status: 503 }));
    expect(await verificarTurnstile('token', 'secreto', httpError)).toBe(false);
  });
});
