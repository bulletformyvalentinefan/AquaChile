-- S2: auditoría, expediente y acceso tokenizado del candidato.
create table public.eventos_auditoria (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.usuarios (id),
  actor_rol   text,
  entidad     text not null,
  entidad_id  uuid,
  accion      text not null,
  datos       jsonb not null default '{}'::jsonb,
  creado_en   timestamptz not null default now()
);

create index eventos_auditoria_entidad_idx on public.eventos_auditoria (entidad, entidad_id, creado_en desc);
create index eventos_auditoria_actor_idx on public.eventos_auditoria (actor_id, creado_en desc);

alter table public.eventos_auditoria enable row level security;

create table public.acceso_candidato (
  id              uuid primary key default gen_random_uuid(),
  postulacion_id  uuid not null references public.postulaciones (id) on delete cascade,
  candidato_id    uuid references public.candidatos (id) on delete cascade,
  token_hash      text not null unique,
  expira_en       timestamptz not null,
  revocado_en     timestamptz,
  creado_en       timestamptz not null default now()
);

alter table public.acceso_candidato enable row level security;

create table public.solicitudes_derecho (
  id              uuid primary key default gen_random_uuid(),
  candidato_id    uuid references public.candidatos (id) on delete set null,
  postulacion_id  uuid references public.postulaciones (id) on delete set null,
  tipo            text not null check (tipo in ('acceso', 'rectificacion', 'supresion')),
  detalle         text not null default '',
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'resuelta', 'rechazada')),
  creado_en       timestamptz not null default now()
);

alter table public.solicitudes_derecho enable row level security;

alter table public.candidatos
  add column preferencias_contacto jsonb not null default '{"email":true}'::jsonb;
