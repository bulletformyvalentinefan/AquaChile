-- Esquema MVP · Evaluaciones psicolaborales (PostgreSQL / Supabase).
-- Ejecutar con `pnpm --filter backend db:init` o pegándolo en Supabase → SQL Editor.
-- ATENCIÓN: borra y recrea las tablas. Usar solo con datos ficticios.

-- Tablas del esquema actual y de versiones anteriores. Incluir las antiguas
-- permite volver a ejecutar db:init sobre una base que ya tenía el proyecto previo.
drop table if exists public.notificaciones cascade;
drop table if exists public.eventos cascade;
drop table if exists public.asignaciones cascade;
drop table if exists public.documentos cascade;
drop table if exists public.evaluaciones cascade;
drop table if exists public.solicitudes_evaluacion cascade;
drop table if exists public.postulaciones_publicas cascade;
drop table if exists public.postulaciones cascade;
drop table if exists public.solicitudes cascade;
drop table if exists public.candidatos cascade;
drop table if exists public.familias_cargo_plantillas cascade;
drop table if exists public.estados_flujo cascade;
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

-- Evaluaciones psicolaborales (RF09). Una solicitud tiene a lo más una evaluación.
create table public.evaluaciones (
  id                uuid primary key default gen_random_uuid(),
  solicitud_id      uuid not null unique references public.solicitudes (id) on delete cascade,
  fecha_evaluacion  date not null default current_date,
  resultado         text not null check (resultado in ('Recomendado', 'Recomendado con observaciones', 'No recomendado')),
  observaciones     text not null default '',
  estado            text not null default 'Borrador' check (estado in ('Borrador', 'Completada')),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now()
);

create index evaluaciones_estado_idx on public.evaluaciones (estado);

-- Cierra la solicitud en la misma sentencia que completa la evaluación.
create or replace function public.finalizar_solicitud_por_evaluacion()
returns trigger
language plpgsql
as $$
begin
  if new.estado = 'Completada' then
    update public.solicitudes
       set estado = 'Finalizada', actualizado_en = now()
     where id = new.solicitud_id
       and estado <> 'Finalizada';
  end if;
  return new;
end;
$$;

drop trigger if exists evaluaciones_finalizan_solicitud on public.evaluaciones;
create trigger evaluaciones_finalizan_solicitud
after insert or update of estado on public.evaluaciones
for each row execute function public.finalizar_solicitud_por_evaluacion();

-- Postulaciones recibidas desde el portal público (RF-PUB).
create table public.postulaciones (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null check (char_length(nombre) >= 3),
  correo            text not null,
  telefono          text not null,
  cargo             text not null,
  familia           text not null,
  mensaje           text not null default '',
  cv_url            text,
  estado            text not null default 'Pendiente' check (estado in ('Pendiente', 'Aceptada', 'Rechazada')),
  consentimiento_en timestamptz not null default now(),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now()
);

create index postulaciones_estado_idx on public.postulaciones (estado, creado_en);

-- Solo el backend accede a la base. Con RLS activo y sin políticas, la API pública
-- de Supabase (anon key) no puede leer ni escribir estas tablas.
alter table public.usuarios      enable row level security;
alter table public.candidatos    enable row level security;
alter table public.solicitudes   enable row level security;
alter table public.evaluaciones  enable row level security;
alter table public.postulaciones enable row level security;
