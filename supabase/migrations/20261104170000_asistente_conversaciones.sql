-- Conversaciones del asistente interno. Cada hilo queda ligado a un usuario y,
-- cuando corresponde, a la solicitud o al candidato del que habla.
create table public.conversaciones (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references public.usuarios (id) on delete cascade,
  titulo         text not null check (char_length(titulo) between 1 and 200),
  contexto_tipo  text not null check (contexto_tipo in ('solicitud', 'candidato', 'general')),
  contexto_id    uuid,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  archivada_en   timestamptz,
  constraint conversaciones_contexto_check check (
    (contexto_tipo = 'general' and contexto_id is null)
    or (contexto_tipo in ('solicitud', 'candidato') and contexto_id is not null)
  )
);

create index conversaciones_usuario_idx
  on public.conversaciones (usuario_id, actualizado_en desc)
  where archivada_en is null;

create index conversaciones_contexto_idx
  on public.conversaciones (usuario_id, contexto_tipo, contexto_id);

create table public.conversacion_mensajes (
  id              uuid primary key default gen_random_uuid(),
  conversacion_id uuid not null references public.conversaciones (id) on delete cascade,
  rol             text not null check (rol in ('usuario', 'asistente')),
  texto           text not null check (char_length(texto) > 0),
  aviso           text,
  modelo          text,
  creado_en       timestamptz not null default now()
);

create index conversacion_mensajes_conversacion_idx
  on public.conversacion_mensajes (conversacion_id, creado_en);

-- Igual que el resto de tablas: el backend entra con la conexión Postgres y la
-- Data API pública de Supabase queda sin acceso.
alter table public.conversaciones enable row level security;
alter table public.conversacion_mensajes enable row level security;
