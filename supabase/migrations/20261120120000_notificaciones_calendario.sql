-- Notificaciones por correo y calendario de entrevistas.
-- El correo se entrega por HTTP a Maddy/smtp2http; Postgres guarda la cola y el historial.

create table public.mensajes (
  id              uuid primary key default gen_random_uuid(),
  candidato_id    uuid references public.candidatos (id) on delete set null,
  solicitud_id    uuid references public.solicitudes (id) on delete cascade,
  postulacion_id  uuid references public.postulaciones (id) on delete set null,
  destinatario    text not null,
  plantilla       text not null,
  asunto          text not null,
  cuerpo          text not null,
  estado          text not null default 'pendiente'
    check (estado in ('pendiente', 'procesando', 'enviado', 'error')),
  intentos        integer not null default 0,
  proximo_intento timestamptz not null default now(),
  ultimo_error    text,
  metadata        jsonb not null default '{}'::jsonb,
  creado_en       timestamptz not null default now(),
  enviado_en      timestamptz
);

create index mensajes_estado_idx on public.mensajes (estado, proximo_intento);
create index mensajes_solicitud_idx on public.mensajes (solicitud_id, creado_en desc);
create index mensajes_candidato_idx on public.mensajes (candidato_id, creado_en desc);

alter table public.mensajes enable row level security;

alter table public.solicitudes
  add column calendario_tipo text
    check (calendario_tipo in ('teams', 'google', 'local')),
  add column calendar_event_url text,
  add column google_event_id text;
