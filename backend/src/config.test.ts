import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DATABASE_URL = 'postgresql://usuario:clave@localhost:5432/aquachile';
const ASISTENTE_URL = 'http://aquachile-asistente:8080';

describe('config del backend', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('DATABASE_URL', DATABASE_URL);
    vi.stubEnv('ASISTENTE_URL', ASISTENTE_URL);
    vi.stubEnv('TRUST_PROXY', '');
    vi.stubEnv('AZURE_TENANT_ID', '');
    vi.stubEnv('AZURE_CLIENT_ID', '');
    vi.stubEnv('AZURE_CLIENT_SECRET', '');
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
    vi.stubEnv('AZURE_TENANT_ID', 'tenant');
    vi.stubEnv('AZURE_CLIENT_ID', 'client');
    vi.stubEnv('AZURE_CLIENT_SECRET', 'secret');
    vi.stubEnv('SESSION_SECRET', 'firma');

    const { config } = await import('./config.js');
    expect(config.asistenteToken).toBe('secreto');
  });

  it('no arranca en producción sin SESSION_SECRET', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', 'secreto');
    vi.stubEnv('AZURE_TENANT_ID', 'tenant');
    vi.stubEnv('AZURE_CLIENT_ID', 'client');
    vi.stubEnv('AZURE_CLIENT_SECRET', 'secret');

    await expect(import('./config.js')).rejects.toThrow(/SESSION_SECRET/);
  });

  it.each(['1', '0.0.0.0/0'])('rechaza confianza por saltos o en toda la red: %s', async (valor) => {
    vi.stubEnv('TRUST_PROXY', valor);
    await expect(import('./config.js')).rejects.toThrow(/TRUST_PROXY/);
  });

  it('acepta IP y CIDR explícitos y no confía por defecto', async () => {
    expect((await import('./config.js')).config.trustProxy).toEqual([]);
    vi.resetModules();
    vi.stubEnv('TRUST_PROXY', '127.0.0.1/32, ::1/128, 10.42.1.5');
    expect((await import('./config.js')).config.trustProxy).toEqual(['127.0.0.1/32', '::1/128', '10.42.1.5']);
  });

  it('no arranca en producción sin credenciales de Azure', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ASISTENTE_INTERNAL_TOKEN', 'secreto');

    await expect(import('./config.js')).rejects.toThrow(/Microsoft Graph/);
  });

  it('acepta credenciales de Azure', async () => {
    vi.stubEnv('AZURE_TENANT_ID', 'tenant');
    vi.stubEnv('AZURE_CLIENT_ID', 'client');
    vi.stubEnv('AZURE_CLIENT_SECRET', 'secret');

    const { config } = await import('./config.js');
    expect(config.azureTenantId).toBe('tenant');
    expect(config.azureClientId).toBe('client');
  });

  it('usa valores por defecto de sesión y pool', async () => {
    const { config } = await import('./config.js');
    expect(config.sessionHoras).toBe(12);
    expect(config.poolMax).toBe(5);
  });

  it('acepta SESSION_HORAS y PG_POOL_MAX dentro de rango', async () => {
    vi.stubEnv('SESSION_HORAS', '4');
    vi.stubEnv('PG_POOL_MAX', '10');

    const { config } = await import('./config.js');
    expect(config.sessionHoras).toBe(4);
    expect(config.poolMax).toBe(10);
  });

  it.each([
    ['SESSION_HORAS', '0'],
    ['SESSION_HORAS', '200'],
    ['PG_POOL_MAX', '0'],
    ['PG_POOL_MAX', '100'],
  ])('rechaza %s=%s fuera de rango', async (nombre, valor) => {
    vi.stubEnv(nombre, valor);
    await expect(import('./config.js')).rejects.toThrow(/Configuración inválida/);
  });
});
