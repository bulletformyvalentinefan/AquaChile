-- Esquema AquaChile · Reclutamiento y Selección (Supabase / Postgres).
-- Ejecutar en Supabase → SQL Editor. Reemplaza el Excel de control y el Planner.

create table if not exists public.solicitudes (
  id                    uuid primary key default gen_random_uuid(),
  creada_en             timestamptz not null default now(),
  reclutador            text not null,
  candidato             text not null check (char_length(candidato) >= 3),
  origen                text not null check (origen in ('Externo', 'Interno')),
  familia               text not null,
  cargo                 text not null,
  ubicacion             text not null,
  requiere_referencias  boolean not null default false,
  ceco                  text not null check (ceco ~ '^[0-9]{3,10}$'),
  cv_nombre             text not null,
  descriptor_nombre     text not null,
  aspectos              text not null default '',
  es_referido           boolean not null default false,
  estado                text not null default 'Evaluación recibida'
                        check (estado in ('Evaluación recibida', 'Entrevista agendada', 'Entrevista realizada', 'Informe enviado')),
  fecha_entrevista      date,
  fecha_envio           date,
  categoria             text check (categoria in ('Recomendado', 'Recomendado con observaciones', 'No recomendado'))
);

create index if not exists solicitudes_estado_idx on public.solicitudes (estado);
create index if not exists solicitudes_familia_idx on public.solicitudes (familia);

alter table public.solicitudes enable row level security;

-- SOLO PARA LA DEMO con datos ficticios: permite leer/crear/editar con la anon key.
-- Antes de usar datos reales, reemplazar por políticas para usuarios autenticados
-- del equipo de Reclutamiento (Supabase Auth).
drop policy if exists "demo lectura" on public.solicitudes;
drop policy if exists "demo insercion" on public.solicitudes;
drop policy if exists "demo edicion" on public.solicitudes;
create policy "demo lectura"   on public.solicitudes for select to anon using (true);
create policy "demo insercion" on public.solicitudes for insert to anon with check (true);
create policy "demo edicion"   on public.solicitudes for update to anon using (true) with check (true);
