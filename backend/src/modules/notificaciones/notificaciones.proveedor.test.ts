import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearProveedorCorreo } from './notificaciones.proveedor.js';
import type { Mensaje } from './notificaciones.model.js';

const mensaje = (extra: Partial<Mensaje> = {}): Mensaje => ({
  id: 'm1',
  candidatoId: null,
  solicitudId: null,
  postulacionId: null,
  destinatario: 'ana@correo.test',
  plantilla: 'entrevista_agendada',
  asunto: 'Entrevista agendada',
  cuerpo: 'Hola Ana\n\nNos vemos el martes.',
  estado: 'procesando',
  intentos: 1,
  proximoIntento: '2026-11-23T00:00:00Z',
  ultimoError: null,
  metadata: {},
  creadoEn: '2026-11-23T00:00:00Z',
  enviadoEn: null,
  ...extra,
});

const config = { apiKey: 'k-test', dominio: 'aquachile.plop.blog', replyTo: 'rrhh@correo.test', timeoutMs: 1000, enviarReal: true };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('proveedor Brevo', () => {
  it('no llama a Brevo si el envío real está desactivado', async () => {
    const fetchFalso = vi.fn(async () => new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchFalso);

    await crearProveedorCorreo({ ...config, enviarReal: false }).enviar(mensaje());

    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('envía con el alias del remitente y el .ics adjunto', async () => {
    const fetchFalso = vi.fn(async () => new Response('{"messageId":"x"}', { status: 201 }));
    vi.stubGlobal('fetch', fetchFalso);

    await crearProveedorCorreo(config).enviar(mensaje({
      metadata: { ics: 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n', replyTo: 'ana@correo.test' },
    }));

    const [url, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo.sender).toEqual({ name: 'Reclutamiento AquaChile', email: 'entrevistas@aquachile.plop.blog' });
    expect(cuerpo.replyTo).toEqual({ email: 'ana@correo.test' });
    expect(cuerpo.htmlContent).toContain('<html lang="es">');
    expect(cuerpo.attachment[0].name).toBe('invitacion.ics');
    expect(Buffer.from(cuerpo.attachment[0].content, 'base64').toString('utf8')).toContain('BEGIN:VCALENDAR');
  });

  it('usa el remitente de cada flujo y cae al Reply-To de configuración', async () => {
    const fetchFalso = vi.fn(async () => new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchFalso);

    await crearProveedorCorreo(config).enviar(mensaje({ plantilla: 'informacion_adicional' }));

    const [, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo.sender.email).toBe('documentacion@aquachile.plop.blog');
    expect(cuerpo.replyTo).toEqual({ email: 'rrhh@correo.test' });
    expect(cuerpo.attachment).toBeUndefined();
  });

  it('marca como permanente un rechazo de Brevo sin saldo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('sin saldo', { status: 402 })));
    await expect(crearProveedorCorreo(config).enviar(mensaje())).rejects.toMatchObject({
      message: 'Brevo 402: sin saldo',
      reintentable: false,
    });
  });

  it('reintenta un límite de envíos o una caída de Brevo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('rate limit', { status: 429 })));
    await expect(crearProveedorCorreo(config).enviar(mensaje())).rejects.toMatchObject({ reintentable: true });

    vi.stubGlobal('fetch', vi.fn(async () => new Response('caído', { status: 503 })));
    await expect(crearProveedorCorreo(config).enviar(mensaje())).rejects.toMatchObject({ reintentable: true });
  });

  it('conserva la causa de un fallo de red y lo marca reintentable', async () => {
    const causa = Object.assign(new Error('getaddrinfo ENOTFOUND api.brevo.com'), { code: 'ENOTFOUND' });
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw Object.assign(new Error('fetch failed'), { cause: causa });
    }));

    await expect(crearProveedorCorreo(config).enviar(mensaje())).rejects.toMatchObject({
      message: 'No se pudo conectar con Brevo (ENOTFOUND): getaddrinfo ENOTFOUND api.brevo.com',
      reintentable: true,
    });
  });

  it('sin API key solo registra en el log', async () => {
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});

    await crearProveedorCorreo({ ...config, apiKey: '' }).enviar(mensaje());

    expect(fetchFalso).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
