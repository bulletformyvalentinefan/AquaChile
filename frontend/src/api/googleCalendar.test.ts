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
      summary: 'Entrevista de evaluación (demo)',
      start: { dateTime: '2026-11-10T23:45:00', timeZone: 'America/Santiago' },
      end: { dateTime: '2026-11-11T00:15:00', timeZone: 'America/Santiago' },
    });
  });

  it('recupera el evento existente si se vuelve a guardar la misma entrevista', async () => {
    fetchGoogle.mockResolvedValueOnce(new Response(null, { status: 409 })).mockResolvedValueOnce(Response.json({ htmlLink }));
    const { crearEventoGoogle } = await import('./googleCalendar');

    await expect(crearEventoGoogle(entrevista)).resolves.toBe(htmlLink);
    const [insercion, consulta] = fetchGoogle.mock.calls;
    const id = JSON.parse(insercion![1].body).id;
    expect(consulta![0]).toBe(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${id}`);
    expect(consulta![1].method).toBeUndefined();
  });

  it('no llama a la API cuando se cierra la ventana de autorización', async () => {
    simularGoogle(false);
    const { crearEventoGoogle } = await import('./googleCalendar');

    await expect(crearEventoGoogle(entrevista)).rejects.toThrow('No se completó la conexión');
    expect(fetchGoogle).not.toHaveBeenCalled();
  });
});
