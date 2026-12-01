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
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', 'secreto-de-prueba-con-32-caracteres');

    const { config } = await import('./config.js');
    expect(config.internalToken).toBe('secreto-de-prueba-con-32-caracteres');
  });

  it('reconoce OpenCode cuando hay API key', async () => {
    vi.stubEnv('LLM_CADENA', 'opencode:deepseek-v4.1-flash');
    vi.stubEnv('OPENCODE_API_KEY', 'oc_sk_prueba');

    const { llmConfigurado } = await import('./config.js');
    expect(llmConfigurado()).toBe(true);
  });
});
