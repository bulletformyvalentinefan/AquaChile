import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarSesion } from '../lib/sesion';
import { ErrorApi, pedir, query } from './cliente';

afterEach(() => vi.unstubAllGlobals());

function respuesta(status: number, cuerpo: unknown) {
  return Promise.resolve(new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } }));
}

function cabeceras(fetch: ReturnType<typeof vi.fn>) {
  const llamada = fetch.mock.calls[0] as unknown as [string, RequestInit];
  return llamada[1].headers as Headers;
}

describe('pedir', () => {
  it('devuelve el JSON de una respuesta correcta', async () => {
    const fetch = vi.fn(() => respuesta(200, [{ id: 1 }]));
    vi.stubGlobal('fetch', fetch);
    expect(await pedir('/api/x')).toEqual([{ id: 1 }]);
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/api/x', expect.anything());
    expect(cabeceras(fetch).get('Content-Type')).toBe('application/json');
    expect(cabeceras(fetch).get('x-usuario-id')).toBeNull();
  });

  it('envía x-usuario-id cuando hay una sesión guardada', async () => {
    guardarSesion({ id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Analista', correo: 'analista@demo.cl', rol: 'analista' });
    const fetch = vi.fn(() => respuesta(200, []));
    vi.stubGlobal('fetch', fetch);
    await pedir('/api/candidatos');
    expect(cabeceras(fetch).get('x-usuario-id')).toBe('00000000-0000-4000-8000-000000000002');
  });

  it('convierte errores de la API en ErrorApi con sus campos', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respuesta(400, { error: 'Datos inválidos', campos: { cargo: 'Ingresa el cargo' } })));
    const e = await pedir('/api/x').catch((err) => err);
    expect(e).toBeInstanceOf(ErrorApi);
    expect(e).toMatchObject({ status: 400, message: 'Datos inválidos', campos: { cargo: 'Ingresa el cargo' } });
  });

  it('avisa cuando el backend no responde', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(pedir('/api/x')).rejects.toThrow(/No se pudo conectar/);
  });
});

describe('query', () => {
  it('omite valores vacíos y codifica el resto', () => {
    expect(query({ q: 'José Pérez', estado: '', familia: undefined, hasta: '2026-10-31' })).toBe('?q=Jos%C3%A9+P%C3%A9rez&hasta=2026-10-31');
    expect(query({})).toBe('');
  });
});
