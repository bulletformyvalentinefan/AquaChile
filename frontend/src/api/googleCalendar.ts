const SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID?.trim() ?? '';
export const ZONA_ENTREVISTA = 'America/Santiago';

interface OAuth {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    include_granted_scopes: boolean;
    callback: (respuesta: { access_token?: string; scope?: string }) => void;
    error_callback: () => void;
  }): { requestAccessToken(opciones: { prompt: string }): void };
}

function oauthGoogle() {
  return (window as Window & { google?: { accounts?: { oauth2?: OAuth } } }).google?.accounts?.oauth2;
}

let cargaGoogle: Promise<void> | undefined;

export function cargarGoogleCalendar(): Promise<void> {
  if (oauthGoogle()) return Promise.resolve();
  cargaGoogle ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    function fallar() {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('No se pudo cargar la conexión con Google Calendar.'));
    }
    const timeout = window.setTimeout(fallar, 15_000);
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      if (oauthGoogle()) resolve();
      else fallar();
    };
    script.onerror = fallar;
    document.head.append(script);
  }).catch((error: unknown) => {
    cargaGoogle = undefined;
    throw error;
  });
  return cargaGoogle;
}

// Debe ejecutarse directamente desde el clic para que el navegador permita el popup.
function pedirToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth = oauthGoogle();
    if (!oauth || !GOOGLE_CLIENT_ID) {
      reject(new Error('Google Calendar no está disponible.'));
      return;
    }
    oauth.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPE,
      include_granted_scopes: false,
      callback: ({ access_token, scope }) => {
        if (access_token && scope?.split(/\s+/).includes(SCOPE)) resolve(access_token);
        else reject(new Error('Autoriza el acceso al calendario para crear el evento.'));
      },
      error_callback: () => reject(new Error('No se completó la conexión con Google. Vuelve a intentarlo.')),
    }).requestAccessToken({ prompt: 'select_account' });
  });
}

export interface EntrevistaCalendar {
  id: string;
  fecha: string;
  hora: string;
}

export async function crearEventoGoogle({ id, fecha, hora }: EntrevistaCalendar): Promise<string> {
  const inicio = `${fecha}T${hora}:00`;
  // Aritmética de calendario local, independiente de la zona del navegador.
  const fin = new Date(Date.parse(`${inicio}Z`) + 30 * 60_000).toISOString().slice(0, 19);
  // El ID de Google admite base32hex. Reintentar la misma entrevista no duplica el evento.
  const eventId = `ac${id.replaceAll('-', '').toLowerCase()}${(fecha + hora).replace(/\D/g, '')}`;
  const token = await pedirToken();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  let respuesta = await fetch(`${EVENTS}?sendUpdates=none`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      id: eventId,
      summary: 'Entrevista de evaluación (demo)',
      start: { dateTime: inicio, timeZone: ZONA_ENTREVISTA },
      end: { dateTime: fin, timeZone: ZONA_ENTREVISTA },
    }),
  });
  if (respuesta.status === 409) {
    respuesta = await fetch(`${EVENTS}/${eventId}`, { headers, signal: AbortSignal.timeout(15_000) });
  }
  if (!respuesta.ok) throw new Error('Google Calendar no pudo guardar el evento. Vuelve a intentarlo.');
  const evento: { htmlLink?: string; status?: string } = await respuesta.json();
  if (evento.status === 'cancelled') throw new Error('Este evento fue eliminado en Google Calendar.');
  const enlace = evento.htmlLink ? new URL(evento.htmlLink) : null;
  if (enlace?.protocol !== 'https:' || !(
    enlace.hostname === 'calendar.google.com' ||
    (enlace.hostname === 'www.google.com' && enlace.pathname.startsWith('/calendar/'))
  )) throw new Error('Google Calendar no devolvió un enlace válido para el evento.');
  return enlace.href;
}
