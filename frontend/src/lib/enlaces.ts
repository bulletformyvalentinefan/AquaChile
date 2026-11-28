// Solo enlaces https: evita que un valor guardado se convierta en javascript:.
export function enlaceHttps(url: string | null | undefined): string | undefined {
  try {
    const enlace = new URL(url ?? '');
    return enlace.protocol === 'https:' ? enlace.href : undefined;
  } catch {
    return undefined;
  }
}

// Un enlace de Google Calendar debe ser del calendario, no el join de Teams.
export function enlaceGoogleCalendar(url: string | null | undefined): string | undefined {
  const enlace = enlaceHttps(url);
  if (!enlace) return undefined;
  const urlObjeto = new URL(enlace);
  const esGoogle = urlObjeto.hostname === 'calendar.google.com'
    || (urlObjeto.hostname === 'www.google.com' && urlObjeto.pathname.startsWith('/calendar/'));
  return esGoogle ? enlace : undefined;
}
