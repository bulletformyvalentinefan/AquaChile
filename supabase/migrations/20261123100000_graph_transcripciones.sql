-- Suscripciones Graph para detectar transcripciones de Teams sin polling manual.
create table public.graph_subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  subscription_id     text not null unique,
  resource            text not null,
  client_state        text not null,
  expiration_datetime timestamptz not null,
  estado              text not null default 'activa' check (estado in ('activa', 'error')),
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now()
);

create index graph_subscriptions_activa_idx
  on public.graph_subscriptions (resource, expiration_datetime desc)
  where estado = 'activa';

alter table public.graph_subscriptions enable row level security;

-- Idempotencia de notificaciones: la misma transcripción no se procesa dos veces.
create table public.graph_eventos (
  id               uuid primary key default gen_random_uuid(),
  notification_key text not null unique,
  subscription_id  text,
  resource         text not null,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'procesado', 'error')),
  error            text,
  creado_en        timestamptz not null default now(),
  procesado_en     timestamptz
);

alter table public.graph_eventos enable row level security;
