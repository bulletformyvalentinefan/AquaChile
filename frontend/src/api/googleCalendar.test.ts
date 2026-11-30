import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scope = 'https://www.googleapis.com/auth/calendar.events.owned';
const entrevista = { id: '00000000-0000-4000-8000-000000000001', fecha: '2026-11-10', hora: '23:45' };
const htmlLink = 'https://www.google.com/calendar/event?eid=demo';
const fetchGoogle = vi.fn();

function simularGoogle(autoriza = true) {
  vi.stubGlobal('google', {
    accounts: {
      oauth2: {
        initTokenClient: ({ callback, error_callback }: {
          callback: (value: { access_token: string; scope: string }) => void;
          error_callback: () => void;
        }) => ({ requestAccessToken: () => autoriza ? callback({ access_token: 'token', scope }) : error_callback() }),
      },
    },
  });
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  fetchGoogle.mockReset();
  vi.stubEnv('VITE_GOOGLE_CALENDAR_CLIENT_ID', 'client.apps.googleusercontent.com');
  vi.stubGlobal('fetch', fetchGoogle);
  simularGoogle();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Google Calendar', () => {
  it('crea un evento sin invitados en la zona de Santiago y maneja el cambio de día', async () => {
    fetchGoogle.mockResolvedValueOnce(Response.json({ htmlLink }));
    const { crearEventoGoogle } = await import('./googleCalendar');

    await expect(crearEventoGoogle(entrevista)).resolves.toBe(htmlLink);
    const [url, request] = fetchGoogle.mock.calls[0]!;
    expect(url).toBe('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=none');
    expect(request.method).toBe('POST');
    expect(request.headers.Authorization).toBe('Bearer token');
    expect(JSON.parse(request.body)).toEqual({
      id: expect.stringMatching(/^[0-9a-v]+$/),
      summary: 'Entrevista de evaluación',
      start: { dateTime: '2026-11-10T23:45:00', timeZone: 'America/Santiago' },
      end: { dateTime: '2026-11-11T00:15:00', timeZone: 'America/Santiago' },
    });
  });

  it('incluye el detalle de la entrevista y usa el token entregado', async () => {
    fetchGoogle.mockResolvedValueOnce(Response.json({ htmlLink }));
    const { crearEventoGoogle } = await import('./googleCalendar');

    await crearEventoGoogle({
      ...entrevista,
      resumen: 'Entrevista AquaChile · Operador',
      descripcion: 'Entrevista con Pedro Ficticio.',
      ubicacion: 'https://teams.microsoft.com/l/meetup-join/demo',
    }, 'token-directo');

    const [, request] = fetchGoogle.mock.calls[0]!;
    expect(request.headers.Authorization).toBe('Bearer token-directo');
    expect(JSON.parse(request.body)).toMatchObject({
      summary: 'Entrevista AquaChile · Operador',
      description: 'Entrevista con Pedro Ficticio.',
      location: 'https://teams.microsoft.com/l/meetup-join/demo',
    });
  });

  it('actualiza el evento existente si se vuelve a guardar la misma entrevista', async () => {
    fetchGoogle.mockResolvedValueOnce(new Response(null, { status: 409 })).mockResolvedValueOnce(Response.json({ htmlLink }));
    const { crearEventoGoogle } = await import('./googleCalendar');

    await expect(crearEventoGoogle(entrevista)).resolves.toBe(htmlLink);
    const [insercion, actualizacion] = fetchGoogle.mock.calls;
    const id = JSON.parse(insercion![1].body).id;
    expect(actualizacion![0]).toBe(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${id}?sendUpdates=none`);
    expect(actualizacion![1].method).toBe('PATCH');
    expect(JSON.parse(actualizacion![1].body)).not.toHaveProperty('id');
  });

  it('conecta la cuenta y recuerda el correo del calendario', async () => {
    fetchGoogle.mockResolvedValueOnce(Response.json({ id: 'ana@demo.cl', summary: 'Ana' }));
    const { conectarGoogleCalendar, leerConexionGoogle } = await import('./googleCalendar');

    const conexion = await conectarGoogleCalendar('u-admin');

    expect(conexion).toMatchObject({ email: 'ana@demo.cl', resumen: 'Ana' });
    expect(leerConexionGoogle('u-admin')).toMatchObject({ email: 'ana@demo.cl' });
    expect(leerConexionGoogle('otro')).toBeNull();
    expect(fetchGoogle.mock.calls[0]![0]).toBe('https://www.googleapis.com/calendar/v3/calendars/primary');
  });

  it('desconecta la cuenta del navegador', async () => {
    const { conectarGoogleCalendar, borrarConexionGoogle, leerConexionGoogle } = await import('./googleCalendar');
    fetchGoogle.mockResolvedValueOnce(Response.json({ id: 'ana@demo.cl', summary: 'Ana' }));
    await conectarGoogleCalendar('u-admin');
    borrarConexionGoogle('u-admin');
    expect(leerConexionGoogle('u-admin')).toBeNull();
  });

  it('no llama a la API cuando se cierra la ventana de autorización', async () => {
    simularGoogle(false);
    const { crearEventoGoogle } = await import('./googleCalendar');

    await expect(crearEventoGoogle(entrevista)).rejects.toThrow('No se completó la conexión');
    expect(fetchGoogle).not.toHaveBeenCalled();
  });
});

describe('Google Calendar: conexión y utilidades', () => {
  it('lee, completa y borra la conexión guardada', async () => {
    const { leerConexionGoogle, borrarConexionGoogle } = await import('./googleCalendar');
    expect(leerConexionGoogle('u1')).toBeNull();

    window.localStorage.setItem('aquachile.googleCalendar.u1', '{roto');
    expect(leerConexionGoogle('u1')).toBeNull();
    window.localStorage.setItem('aquachile.googleCalendar.u1', JSON.stringify({ email: 'ana@demo.cl' }));
    expect(leerConexionGoogle('u1')).toMatchObject({ email: 'ana@demo.cl', resumen: 'Calendario principal' });

    borrarConexionGoogle('u1');
    expect(leerConexionGoogle('u1')).toBeNull();
  });

  it('genera un id estable y rechaza la conexión cuando falla Google', async () => {
    const { idEventoGoogle, conectarGoogleCalendar } = await import('./googleCalendar');
    expect(idEventoGoogle('00000000-0000-4000-8000-000000000001')).toBe('ac00000000000040008000000000000001');

    fetchGoogle.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(conectarGoogleCalendar('u1')).rejects.toThrow('No se pudo leer tu calendario de Google.');

    fetchGoogle.mockResolvedValueOnce(Response.json({ summary: 'Sin id' }));
    await expect(conectarGoogleCalendar('u1')).rejects.toThrow('Google no devolvió el correo del calendario.');
  });

  it('rechaza el token si el script de Google no está disponible', async () => {
    vi.stubGlobal('google', undefined);
    const { solicitarTokenGoogle } = await import('./googleCalendar');
    await expect(solicitarTokenGoogle()).rejects.toThrow('Google Calendar aún se está preparando');
  });
});
