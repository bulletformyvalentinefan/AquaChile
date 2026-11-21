-- S1: catálogos, perfiles de cargo y requisiciones.
-- La requisición es la entidad que habilita publicar una vacante y recibir postulaciones.

create table public.plantas (
  id        uuid primary key default gen_random_uuid(),
  nombre    text not null unique,
  activo    boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.familias_cargo (
  id        uuid primary key default gen_random_uuid(),
  nombre    text not null unique,
  activo    boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.cargos (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  familia     text not null,
  activo      boolean not null default true,
  creado_en   timestamptz not null default now(),
  unique (nombre, familia)
);

create table public.perfiles_cargo (
  id            uuid primary key default gen_random_uuid(),
  cargo_id      uuid not null references public.cargos (id) on delete cascade,
  version       integer not null,
  estado        text not null default 'borrador' check (estado in ('borrador', 'aprobado', 'archivado')),
  descripcion   text not null default '',
  competencias  jsonb not null default '[]'::jsonb,
  tests         jsonb not null default '[]'::jsonb,
  preguntas     jsonb not null default '[]'::jsonb,
  aprobado_por  uuid references public.usuarios (id),
  aprobado_en   timestamptz,
  creado_en     timestamptz not null default now(),
  unique (cargo_id, version)
);

create table public.requisiciones (
  id              uuid primary key default gen_random_uuid(),
  codigo          text not null unique,
  titulo          text not null,
  planta_id       uuid references public.plantas (id),
  cargo_id        uuid not null references public.cargos (id),
  cargo           text not null,
  familia         text not null,
  headcount       integer not null default 1 check (headcount > 0),
  prioridad       text not null default 'normal' check (prioridad in ('baja', 'normal', 'alta')),
  fecha_requerida date,
  estado          text not null default 'borrador'
    check (estado in ('borrador', 'pendiente', 'aprobada', 'publicada', 'cerrada', 'cancelada')),
  solicitante_id  uuid not null references public.usuarios (id),
  analista_id     uuid references public.usuarios (id),
  descripcion     text not null default '',
  motivo_rechazo  text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

create index requisiciones_estado_idx on public.requisiciones (estado);
create index requisiciones_cargo_idx on public.requisiciones (cargo_id);

create table public.requisicion_aprobaciones (
  id             uuid primary key default gen_random_uuid(),
  requisicion_id uuid not null references public.requisiciones (id) on delete cascade,
  actor_id       uuid not null references public.usuarios (id),
  decision       text not null check (decision in ('aprobada', 'rechazada')),
  comentario     text not null default '',
  creado_en      timestamptz not null default now()
);

alter table public.postulaciones
  add column requisicion_id uuid references public.requisiciones (id),
  add column fuente text not null default 'portal',
  add column consentimiento_version text not null default 'v1',
  add column motivo_rechazo text;

create index postulaciones_requisicion_idx on public.postulaciones (requisicion_id);

insert into public.familias_cargo (nombre) values
  ('Operativo'),
  ('Operativo calificado'),
  ('Operativo calificado AM'),
  ('Administrativo'),
  ('Técnico B C'),
  ('Técnico A'),
  ('Profesional B C'),
  ('Profesional A'),
  ('Profesional B'),
  ('Supervisor A'),
  ('Jefatura'),
  ('Subgerente'),
  ('Gerente'),
  ('Gerente de unidad')
on conflict (nombre) do nothing;

insert into public.plantas (nombre) values
  ('Puerto Montt'),
  ('Puerto Varas'),
  ('Chiloé'),
  ('Aysén'),
  ('Oficina central')
on conflict (nombre) do nothing;
