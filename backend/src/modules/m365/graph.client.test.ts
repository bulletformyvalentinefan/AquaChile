import { describe, expect, it, vi } from 'vitest';
import { crearClienteGraph, GraphError } from './graph.client.js';
import type { WorkspaceM365 } from './m365.model.js';

const WORKSPACE: WorkspaceM365 = {
  id: 1,
  nombre: 'Demo',
  tenantDominio: 'demo.onmicrosoft.com',
  siteId: 'sitio,uno,dos',
  driveId: 'drive-1',
  plannerGroupId: 'grupo-1',
  plannerPlanId: 'plan-1',
  organizerId: 'reclutamiento@demo.cl',
  creadoEn: '2026-11-19T00:00:00Z',
  actualizadoEn: '2026-11-19T00:00:00Z',
};

function json(cuerpo: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function opciones(fetchImpl: typeof fetch, extra: Record<string, unknown> = {}) {
  return {
    tenantId: 'tenant-1',
    clientId: 'client-1',
    clientSecret: 'secret-1',
    baseUrl: 'https://graph.test/v1.0',
    fetchImpl,
    esperar: async () => {},
    ...extra,
  };
}

describe('cliente Graph', () => {
  it('cachea el token entre llamadas', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('login.microsoftonline.com')) {
        return json({ access_token: 'token-1', expires_in: 3600 });
      }
      if (String(url).includes('/buckets')) return json({ value: [] });
      return json({ value: [] });
    }) as unknown as typeof fetch;

    const cliente = crearClienteGraph(opciones(fetchImpl));
    await cliente.listarTareas(WORKSPACE);
    await cliente.listarItems(WORKSPACE, '');

    const llamadasToken = vi.mocked(fetchImpl).mock.calls
      .filter(([url]) => String(url).includes('login.microsoftonline.com'));
    expect(llamadasToken).toHaveLength(1);
  });

  it('reintenta un 429 y luego responde', async () => {
    let intentos = 0;
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('login.microsoftonline.com')) {
        return json({ access_token: 'token-1', expires_in: 3600 });
      }
      intentos += 1;
      if (intentos === 1) return json({ error: { code: 'tooManyRequests' } }, 429, { 'retry-after': '1' });
      return json({ value: [{ id: 'i1', name: 'CV.pdf', size: 10 }] });
    }) as unknown as typeof fetch;

    const cliente = crearClienteGraph(opciones(fetchImpl));
    const items = await cliente.listarItems(WORKSPACE, '');
    expect(items).toHaveLength(1);
    expect(intentos).toBe(2);
  });

  it('tipifica el 403 con request-id', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('login.microsoftonline.com')) {
        return json({ access_token: 'token-1', expires_in: 3600 });
      }
      return json({ error: { code: 'accessDenied' } }, 403, { 'request-id': 'req-123' });
    }) as unknown as typeof fetch;

    const cliente = crearClienteGraph(opciones(fetchImpl));
    await expect(cliente.listarItems(WORKSPACE, '')).rejects.toMatchObject({
      codigo: 'GRAPH_403',
      status: 502,
      requestId: 'req-123',
    });
    await expect(cliente.listarItems(WORKSPACE, '')).rejects.toBeInstanceOf(GraphError);
  });

  it('codifica la ruta del drive por segmentos', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('login.microsoftonline.com')) {
        return json({ access_token: 'token-1', expires_in: 3600 });
      }
      return json({ value: [] });
    }) as unknown as typeof fetch;

    const cliente = crearClienteGraph(opciones(fetchImpl));
    await cliente.listarItems(WORKSPACE, 'Operador de planta/2026');

    const llamada = vi.mocked(fetchImpl).mock.calls
      .map(([url]) => String(url))
      .find((url) => url.includes('/drives/'));
    expect(llamada).toContain('root:/Operador%20de%20planta/2026:/children');
  });
});
