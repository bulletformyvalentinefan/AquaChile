import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DATABASE_URL = 'postgresql://usuario:clave@localhost:5432/aquachile';
const ASISTENTE_URL = 'http://aquachile-asistente:8080';

describe('config del backend', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('DATABASE_URL', DATABASE_URL);
    vi.stubEnv('ASISTENTE_URL', ASISTENTE_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('no arranca en producción con asistente configurado y sin token', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', '');

    await expect(import('./config.js')).rejects.toThrow(/ASISTENTE_INTERNAL_TOKEN/);
  });

  it('arranca en producción con token del asistente', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', 'secreto');

    const { config } = await import('./config.js');
    expect(config.asistenteToken).toBe('secreto');
  });
});
