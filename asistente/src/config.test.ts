import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('config del asistente', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('no arranca en producción sin token interno', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', '');

    await expect(import('./config.js')).rejects.toThrow(/ASISTENTE_INTERNAL_TOKEN/);
  });

  it('arranca en producción con token interno', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', 'secreto');

    const { config } = await import('./config.js');
    expect(config.internalToken).toBe('secreto');
  });
});
