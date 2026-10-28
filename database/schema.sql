-- Esquema MVP · Evaluaciones psicolaborales (PostgreSQL / Supabase).
-- Ejecutar con `pnpm --filter backend db:init` o pegándolo en Supabase → SQL Editor.
-- ATENCIÓN: borra y recrea las tablas. Usar solo con datos ficticios.

drop table if exists public.documentos cascade; -- tabla de una versión anterior
drop table if exists public.evaluaciones cascade;
drop table if exists public.solicitudes cascade;
drop table if exists public.candidatos cascade;
drop table if exists public.usuarios cascade;

-- Usuarios ficticios con rol simulado (RF01).
create table public.usuarios (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  correo     text not null unique,
  rol        text not null check (rol in ('admin', 'analista', 'evaluador', 'jefatura')),
  creado_en  timestamptz not null default now()
);

-- Candidatos (RF02, RF03).
create table public.candidatos (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null check (char_length(nombre) >= 3),
  correo          text not null unique,
  telefono        text not null,
  cargo           text not null,
  familia         text not null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Solicitudes de evaluación (RF04 a RF08).
create table public.solicitudes (
  id               uuid primary key default gen_random_uuid(),
  candidato_id     uuid not null references public.candidatos (id) on delete restrict,
  cargo            text not null,
  familia          text not null,
  fecha_solicitud  date not null default current_date,
  estado           text not null default 'Pendiente' check (estado in ('Pendiente', 'En proceso', 'Finalizada')),
  responsable_id   uuid references public.usuarios (id) on delete set null,
  observaciones    text not null default '',
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

create index solicitudes_candidato_idx   on public.solicitudes (candidato_id);
create index solicitudes_estado_idx      on public.solicitudes (estado);
create index solicitudes_responsable_idx on public.solicitudes (responsable_id);
create index solicitudes_fecha_idx       on public.solicitudes (fecha_solicitud);

-- TODO: tabla `evaluaciones` (RF09). Campos mínimos según el caso:
--   id, solicitud_id (FK a solicitudes), fecha_evaluacion, resultado,
--   observaciones, estado, creado_en, actualizado_en.
--   Definir si una solicitud tiene una o varias evaluaciones (unique en solicitud_id).

-- Solo el backend accede a la base. Con RLS activo y sin políticas, la API pública
-- de Supabase (anon key) no puede leer ni escribir estas tablas.
alter table public.usuarios    enable row level security;
alter table public.candidatos  enable row level security;
alter table public.solicitudes enable row level security;
