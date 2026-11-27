-- Avisos internos (campanita) y preferencias de notificación por usuario.
-- El correo sigue usando la cola de public.mensajes; estas tablas solo
-- guardan el aviso leído/no leído y a qué correo se reenvía.

create table public.avisos (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references public.usuarios (id) on delete cascade,
  tipo        text not null,
  titulo      text not null,
  cuerpo      text not null default '',
  enlace      text,
  leida       boolean not null default false,
  clave       text,
  creado_en   timestamptz not null default now()
);

-- Un aviso por evento y usuario: un reintento no duplica la campanita.
create unique index avisos_clave_idx
  on public.avisos (usuario_id, clave)
  where clave is not null;
create index avisos_usuario_idx
  on public.avisos (usuario_id, leida, creado_en desc);

alter table public.avisos enable row level security;

create table public.preferencias_aviso (
  usuario_id     uuid primary key references public.usuarios (id) on delete cascade,
  campanita      boolean not null default true,
  correo         boolean not null default true,
  correo_destino text,
  actualizado_en timestamptz not null default now()
);

alter table public.preferencias_aviso enable row level security;
