-- ATS básico: cierre con resultado, scorecard, knockout, banco de talentos,
-- origen de campaña, plantillas editables y tiempos de proceso.

alter table public.solicitudes
  add column resultado_proceso text
    check (resultado_proceso in ('Contratado', 'Rechazado', 'Desistió', 'Cerrado')),
  add column motivo_cierre text,
  add column cerrada_en timestamptz,
  add column cerrada_por uuid references public.usuarios (id) on delete set null,
  add column etapa_desde timestamptz not null default now();

create index solicitudes_resultado_idx on public.solicitudes (resultado_proceso, cerrada_en desc);

alter table public.evaluaciones
  add column competencias jsonb not null default '[]'::jsonb;

alter table public.candidatos
  add column tags text[] not null default '{}';

create index candidatos_tags_idx on public.candidatos using gin (tags);

alter table public.requisiciones
  add column filtros jsonb not null default '[]'::jsonb;

alter table public.postulaciones
  add column campana text not null default '',
  add column respuestas_filtro jsonb not null default '{}'::jsonb,
  add column filtro_estado text not null default 'pendiente'
    check (filtro_estado in ('pendiente', 'cumple', 'no_cumple'));

create index postulaciones_filtro_idx on public.postulaciones (filtro_estado);

create table public.plantillas_mensaje (
  clave          text primary key,
  asunto         text not null,
  cuerpo         text not null,
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references public.usuarios (id) on delete set null
);

alter table public.plantillas_mensaje enable row level security;

-- Las plantillas se administran desde la API con la conexión Postgres.
-- Sin políticas, la Data API pública de Supabase queda denegada.
