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

  it('recorre las operaciones de SharePoint, Planner, Teams y suscripciones', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      const m = init?.method ?? 'GET';
      if (u.includes('login.microsoftonline.com')) return json({ access_token: 'token-1', expires_in: 3600 });
      if (u.includes('/tasks')) {
        if (u.includes('/tasks/task-1')) return json({ '@odata.etag': 'etag-1' });
        if (m === 'POST') return json({ id: 'task-nueva' });
        if (m === 'PATCH') return new Response(null, { status: 204 });
        return json({ value: [{ id: 'task-1', title: 'Entrevista', bucketId: 'b1', percentComplete: 0, createdDateTime: '2026-11-01T00:00:00Z' }] });
      }
      if (u.includes('/buckets')) {
        if (m === 'POST') return json({ id: 'b-nuevo' });
        return json({ value: [{ id: 'b1', name: 'Evaluación Recibida', orderHint: '!' }] });
      }
      if (u.includes('/planner/plans/')) return json({ title: 'Reclutamiento' });
      if (u.includes('/drives?')) return json({ value: [{ id: 'drive-1', name: 'Documents' }] });
      if (u.includes('/sites/')) return json({ displayName: 'Reclutamiento', webUrl: 'https://sp.demo' });
      if (u.includes('calendarView')) {
        return json({ value: [{ id: 'ev-1', subject: 'Entrevista', start: { dateTime: '2026-11-30T10:00:00', timeZone: 'UTC' }, end: { dateTime: '2026-11-30T11:00:00', timeZone: 'UTC' }, isOnlineMeeting: true, onlineMeeting: { joinUrl: 'https://teams.demo/join' }, webLink: 'https://outlook.demo/ev' }] });
      }
      if (u.includes('page=2') || u.includes('/root:/')) return json({ value: [] });
      if (u.includes('/content')) {
        if (m === 'PUT') return json({ id: 'item-1', name: 'CV.pdf', size: 10, webUrl: 'https://sp.demo/cv' });
        if (u.includes('/transcripts/')) return new Response('WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHola', { status: 200, headers: { 'content-type': 'text/vtt' } });
        return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { 'content-type': 'application/pdf' } });
      }
      if (u.includes('/transcripts')) return json({ value: [{ id: 'tr-1', createdDateTime: '2026-11-30T12:00:00Z' }] });
      if (u.includes('/onlineMeetings')) {
        if (m === 'PATCH') return new Response(null, { status: 204 });
        return json({ value: [{ id: 'om-1' }] });
      }
      if (u.includes('/subscriptions')) {
        if (m === 'DELETE') return new Response(null, { status: 204 });
        if (m === 'PATCH') return json({ id: 'sub-1', expirationDateTime: '2026-12-01T00:00:00Z' });
        return json({ id: 'sub-1', expirationDateTime: '2026-12-01T00:00:00Z' });
      }
      if (u.includes('/sendMail')) return new Response(null, { status: 202 });
      if (u.includes('/events')) {
        if (m === 'DELETE') return json({ error: { code: 'ErrorItemNotFound' } }, 404);
        if (m === 'PATCH') return json({ id: 'ev-1' });
        return json({ id: 'ev-1', onlineMeeting: { joinUrl: 'https://teams.demo/join' } });
      }
      if (m === 'POST' && u.includes('/children')) return json({ id: 'carpeta-1', webUrl: 'https://sp.demo/carpeta' });
      if (u.includes('/workbook/')) return new Response(null, { status: 200 });
      if (u.includes('/root/delta')) return json({ value: [], '@odata.deltaLink': 'https://graph.test/delta?token=1' });
      if (u.includes('/root/children')) return json({ value: [{ id: 'f1', name: 'A', folder: {} }, { id: 'i1', name: 'CV.pdf', file: {}, size: 10, webUrl: 'https://sp.demo/cv' }], '@odata.nextLink': `${u}&page=2` });
      if (m === 'PATCH') return json({ id: 'item-1', name: 'CV.pdf', size: 10, webUrl: 'https://sp.demo/cv' });
      if (m === 'PUT') return json({ id: 'item-1', name: 'CV.pdf', size: 10, webUrl: 'https://sp.demo/cv' });
      if (m === 'DELETE') return new Response(null, { status: 204 });
      return json({ value: [] });
    }) as unknown as typeof fetch;

    const cliente = crearClienteGraph(opciones(fetchImpl));
    const ws = { ...WORKSPACE, senderEmail: 'rrhh@demo.cl' };
    const join = 'https://teams.demo/join?context=%7B%22Oid%22%3A%22user-1%22%7D';

    const prueba = await cliente.probar(ws);
    expect(prueba.ok).toBe(true);
    expect(prueba.comprobaciones.map((c) => c.nombre)).toEqual(['Sitio', 'Biblioteca', 'Planner', 'Teams']);

    expect(await cliente.listarTareas(ws)).toHaveLength(1);
    expect(await cliente.listarItems(ws, '')).toHaveLength(2);
    expect(await cliente.listarReuniones(ws, '2026-11-01T00:00:00Z', '2026-11-30T00:00:00Z')).toHaveLength(1);
    expect(await cliente.crearCarpeta(ws, 'Nueva')).toMatchObject({ id: 'carpeta-1' });
    expect(await cliente.crearCarpetaEn(ws, 'padre', 'Hija')).toMatchObject({ id: 'carpeta-1' });
    expect(await cliente.moverCarpeta(ws, 'c1', 'p1', 'Renombrada')).toMatchObject({ id: 'item-1' });
    await cliente.eliminarItem(ws, 'c1');
    expect(await cliente.moverArchivo(ws, 'i1', 'p1', 'CV.pdf')).toMatchObject({ esCarpeta: false });
    expect(await cliente.asegurarRuta(ws, ['A', 'B'])).toMatchObject({ id: 'carpeta-1' });
    expect(await cliente.subirArchivo(ws, 'f1', 'CV.pdf', new Uint8Array([1]), 'application/pdf')).toMatchObject({ id: 'item-1' });
    expect(await cliente.descargarArchivo(ws, 'i1')).toEqual({ contenido: new Uint8Array([37, 80, 68, 70]), mime: 'application/pdf' });

    expect(await cliente.listarBuckets(ws)).toHaveLength(1);
    expect(await cliente.crearBucket(ws, 'Etapa')).toMatchObject({ id: 'b-nuevo' });
    expect(await cliente.crearTareaPlanner(ws, 'Tarea', 'b1')).toMatchObject({ id: 'task-nueva' });
    await cliente.moverTareaPlanner(ws, 'task-1', 'b1');
    await cliente.enviarCorreo(ws, 'a@demo.cl', 'Asunto', 'Cuerpo');
    expect(await cliente.crearReunion(ws, { asunto: 'Entrevista', inicio: '2026-11-30T10:00:00', fin: '2026-11-30T11:00:00', invitados: [] })).toMatchObject({ id: 'ev-1' });
    await cliente.moverReunion(ws, 'ev-1', { inicio: '2026-11-30T10:00:00', fin: '2026-11-30T11:00:00' });
    await cliente.eliminarReunion(ws, 'ev-inexistente');
    expect(await cliente.obtenerOnlineMeetingId(ws, join)).toBe('om-1');
    await cliente.actualizarReunionOnline(ws, 'om-1', { allowRecording: true }, join);
    expect(await cliente.listarTranscripciones(ws, 'om-1', join)).toEqual([{ id: 'tr-1', creadaEn: '2026-11-30T12:00:00Z' }]);
    expect(await cliente.descargarTranscripcion(ws, 'om-1', 'tr-1', join)).toContain('WEBVTT');
    expect(await cliente.crearSuscripcion({ resource: '/me', notificationUrl: 'https://x', clientState: 's', expirationDateTime: '2026-12-01T00:00:00Z' })).toMatchObject({ id: 'sub-1' });
    expect(await cliente.renovarSuscripcion('sub-1', '2026-12-02T00:00:00Z')).toMatchObject({ id: 'sub-1' });
    await cliente.eliminarSuscripcion('sub-1');
    await cliente.escribirRangoExcel(ws, 'i1', 'Hoja', 'A1:B2', [[1, 2], [3, 4]]);
    expect(await cliente.deltaDrive(ws)).toMatchObject({ deltaLink: 'https://graph.test/delta?token=1' });
  });

  it('falla con mensajes claros cuando faltan configuración o credenciales', async () => {
    const sinToken = vi.fn(async () => json({ error: 'invalid_client' }, 400)) as unknown as typeof fetch;
    const prueba = await crearClienteGraph(opciones(sinToken)).probar(WORKSPACE);
    expect(prueba.ok).toBe(false);
    expect(prueba.comprobaciones[0].nombre).toBe('Autenticación');

    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('login.microsoftonline.com')) return json({ access_token: 'token-1', expires_in: 3600 });
      if (u.includes('/tasks/')) return json({});
      if (String(init?.method) === 'PATCH') return new Response(null, { status: 204 });
      return json({ value: [] });
    }) as unknown as typeof fetch;
    const cliente = crearClienteGraph(opciones(fetchImpl));

    await expect(cliente.listarBuckets({ ...WORKSPACE, plannerPlanId: null })).rejects.toMatchObject({ status: 409 });
    await expect(cliente.enviarCorreo({ ...WORKSPACE, senderEmail: null }, 'a@demo.cl', 'x', 'y')).rejects.toMatchObject({ status: 409 });
    await expect(cliente.crearReunion({ ...WORKSPACE, organizerId: null }, { asunto: 'x', inicio: 'x', fin: 'x', invitados: [] })).rejects.toMatchObject({ status: 409 });
    await expect(cliente.moverReunion({ ...WORKSPACE, organizerId: null }, 'ev', { inicio: 'x', fin: 'x' })).rejects.toMatchObject({ status: 409 });
    await expect(cliente.eliminarReunion({ ...WORKSPACE, organizerId: null }, 'ev')).rejects.toMatchObject({ status: 409 });
    await expect(cliente.asegurarRuta(WORKSPACE, [])).rejects.toMatchObject({ status: 400 });
    await expect(cliente.moverTareaPlanner(WORKSPACE, 'task-sin-etag', 'b1')).rejects.toMatchObject({ status: 502 });
  });
});
