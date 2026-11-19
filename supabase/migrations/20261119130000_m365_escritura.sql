-- Fase 2 M365: cola de sincronización (outbox) y campos de espejo en solicitudes.
-- El worker procesa las filas fuera del request HTTP, con reintentos e idempotencia.
alter table public.solicitudes
  add column sharepoint_folder_id text,
  add column sharepoint_folder_url text,
  add column planner_task_id text,
  add column planner_etag text,
  add column sync_estado text not null default 'PENDIENTE_SYNC'
    check (sync_estado in ('PENDIENTE_SYNC', 'CREANDO_CARPETA', 'PLANNER_OK', 'ERROR_SYNC', 'SINCRONIZADO')),
  add column last_sync_at timestamptz;

create table public.sync_outbox (
  id              uuid primary key default gen_random_uuid(),
  aggregate_type  text not null default 'solicitud',
  aggregate_id    uuid not null,
  operation       text not null check (operation in ('crear_carpeta_sharepoint', 'crear_tarea_planner')),
  payload         jsonb not null default '{}'::jsonb,
  status          text not null default 'pendiente'
    check (status in ('pendiente', 'procesando', 'ok', 'error')),
  attempts        integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index sync_outbox_estado_idx on public.sync_outbox (status, next_attempt_at);

alter table public.sync_outbox enable row level security;
