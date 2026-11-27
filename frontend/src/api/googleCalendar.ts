const SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const CALENDARIO = 'https://www.googleapis.com/calendar/v3/calendars/primary';
const CLAVE_CONEXION = 'aquachile.googleCalendar';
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
function pedirToken(prompt: 'select_account' | ''): Promise<string> {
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
    }).requestAccessToken({ prompt });
  });
}

export interface ConexionGoogle {
  email: string;
  resumen: string;
  conectadoEn: string;
}

function claveConexion(usuarioId: string): string {
  return `${CLAVE_CONEXION}.${usuarioId}`;
}

export function leerConexionGoogle(usuarioId: string): ConexionGoogle | null {
  if (typeof window === 'undefined') return null;
  try {
    const crudo = window.localStorage.getItem(claveConexion(usuarioId));
    if (!crudo) return null;
    const datos = JSON.parse(crudo) as Partial<ConexionGoogle>;
    if (!datos.email) return null;
    return {
      email: datos.email,
      resumen: datos.resumen ?? 'Calendario principal',
      conectadoEn: datos.conectadoEn ?? '',
    };
  } catch {
    return null;
  }
}

function guardarConexionGoogle(usuarioId: string, conexion: ConexionGoogle): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(claveConexion(usuarioId), JSON.stringify(conexion));
  } catch {
    // Sin almacenamiento local la conexión dura solo esta sesión.
  }
}

export function borrarConexionGoogle(usuarioId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(claveConexion(usuarioId));
  } catch {
    // Nada que borrar.
  }
}

// Conecta la cuenta de Google del usuario y recuerda el calendario elegido.
export async function conectarGoogleCalendar(usuarioId: string): Promise<ConexionGoogle> {
  if (!oauthGoogle()) await cargarGoogleCalendar();
  const token = await pedirToken('select_account');
  const respuesta = await fetch(CALENDARIO, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!respuesta.ok) throw new Error('No se pudo leer tu calendario de Google.');
  const calendario = await respuesta.json() as { id?: string; summary?: string };
  if (!calendario.id) throw new Error('Google no devolvió el correo del calendario.');
  const conexion: ConexionGoogle = {
    email: calendario.id,
    resumen: calendario.summary ?? 'Calendario principal',
    conectadoEn: new Date().toISOString(),
  };
  guardarConexionGoogle(usuarioId, conexion);
  return conexion;
}

// Token nuevo para el flujo de agendamiento. Se llama antes del primer await
// para que el popup siga considerado una acción del usuario.
export function solicitarTokenGoogle(): Promise<string> {
  if (!oauthGoogle()) return Promise.reject(new Error('Google Calendar aún se está preparando. Vuelve a intentarlo.'));
  return pedirToken('');
}

export interface EntrevistaCalendar {
  id: string;
  fecha: string;
  hora: string;
  resumen?: string;
  descripcion?: string;
  ubicacion?: string;
}

// ID estable por solicitud: reintentar o reagendar actualiza el mismo evento.
export function idEventoGoogle(id: string): string {
  return `ac${id.replaceAll('-', '').toLowerCase()}`;
}

export async function crearEventoGoogle(
  { id, fecha, hora, resumen, descripcion, ubicacion }: EntrevistaCalendar,
  token?: string,
): Promise<string> {
  const inicio = `${fecha}T${hora}:00`;
  // Aritmética de calendario local, independiente de la zona del navegador.
  const fin = new Date(Date.parse(`${inicio}Z`) + 30 * 60_000).toISOString().slice(0, 19);
  const eventId = idEventoGoogle(id);
  const accessToken = token ?? await pedirToken('select_account');
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  const cuerpo = {
    summary: resumen ?? 'Entrevista de evaluación',
    ...(descripcion ? { description: descripcion } : {}),
    ...(ubicacion ? { location: ubicacion } : {}),
    start: { dateTime: inicio, timeZone: ZONA_ENTREVISTA },
    end: { dateTime: fin, timeZone: ZONA_ENTREVISTA },
  };
  let respuesta = await fetch(`${EVENTS}?sendUpdates=none`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ id: eventId, ...cuerpo }),
  });
  if (respuesta.status === 409) {
    respuesta = await fetch(`${EVENTS}/${eventId}?sendUpdates=none`, {
      method: 'PATCH',
      headers,
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify(cuerpo),
    });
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
