import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi, pedir, registrarExpiracionSesion } from './cliente';

function respuesta(status: number, cuerpo: unknown = { error: 'x' }): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => cuerpo } as Response;
}

describe('pedir', () => {
  beforeEach(() => {
    localStorage.setItem('aquachile.token', 'tok');
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    registrarExpiracionSesion(null);
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('avisa la expiración de sesión ante un 401 autenticado', async () => {
    const manejador = vi.fn();
    registrarExpiracionSesion(manejador);
    vi.mocked(fetch).mockResolvedValue(respuesta(401));

    await expect(pedir('/api/dashboard')).rejects.toBeInstanceOf(ErrorApi);
    expect(manejador).toHaveBeenCalledOnce();
  });

  it('no avisa en el login, donde el 401 es esperable', async () => {
    const manejador = vi.fn();
    registrarExpiracionSesion(manejador);
    vi.mocked(fetch).mockResolvedValue(respuesta(401));

    await expect(pedir('/api/auth/login', { method: 'POST' })).rejects.toBeInstanceOf(ErrorApi);
    expect(manejador).not.toHaveBeenCalled();
  });

  it('no avisa sin token local', async () => {
    localStorage.removeItem('aquachile.token');
    const manejador = vi.fn();
    registrarExpiracionSesion(manejador);
    vi.mocked(fetch).mockResolvedValue(respuesta(401));

    await expect(pedir('/api/dashboard')).rejects.toBeInstanceOf(ErrorApi);
    expect(manejador).not.toHaveBeenCalled();
  });
});
