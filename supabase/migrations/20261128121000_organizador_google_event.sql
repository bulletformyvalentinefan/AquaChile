-- Separa el evento del organizador en Google Calendar del calendario de la
-- entrevista. Antes calendar_event_url mezclaba el enlace de Teams con el
-- evento personal del organizador.
alter table public.solicitudes
  add column if not exists organizador_google_event_url text,
  add column if not exists organizador_google_event_id text;

-- Mueve eventos de Google del organizador que hayan quedado en el campo
-- genérico. No toca entrevistas cuyo calendario es Google (calendario_tipo='google').
update public.solicitudes
set organizador_google_event_url = calendar_event_url,
    organizador_google_event_id = google_event_id,
    calendar_event_url = null,
    google_event_id = null
where calendario_tipo is distinct from 'google'
  and calendar_event_url ~* '^https://(calendar\.google\.com|www\.google\.com/calendar)/';

-- Limpia enlaces de Teams guardados por error en el campo de calendario.
update public.solicitudes
set calendar_event_url = null
where calendario_tipo = 'teams'
  and calendar_event_url ~* '^https://teams\.microsoft\.com/';
