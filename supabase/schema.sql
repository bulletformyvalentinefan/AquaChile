-- ============================================================================
-- AquaChile · Reclutamiento y Selección — Schema Postgres 15 (Supabase)
-- Fuente: docs/ERS.md §6. Solo metadata/URLs; blobs (CV) simulados en MVP.
-- Datos 100% ficticios. RLS productiva queda para fase final (ERS §1.3).
-- ============================================================================

-- --- Tipos ---------------------------------------------------------------
create type origen_tipo as enum ('EXTERNO', 'INTERNO');
create type estado_postulacion as enum ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'EXPIRADA');
create type estado_flujo_tipo as enum (
  'Evaluacion_Recibida',
  'Entrevista_Agendada',
  'Entrevista_Realizada',
  'Informe_Enviado'
);
create type categoria_tipo as enum (
  'Recomendado',
  'Recomendado con observaciones',
  'No recomendado'
);
create type ajuste_tipo as enum ('ALTO', 'MEDIO', 'BAJO');

-- --- Catálogos -----------------------------------------------------------
create table familias_cargo_plantillas (
  id uuid primary key default gen_random_uuid(),
  nombre_familia text not null unique,
  template_excel_id text,
  template_word_id text,
  cell_mapping jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table estados_flujo (
  id smallint primary key,
  nombre estado_flujo_tipo not null unique,
  orden smallint not null
);

-- --- Talent pool ---------------------------------------------------------
create table candidatos (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  origen origen_tipo not null default 'EXTERNO',
  created_at timestamptz not null default now()
);
create index candidatos_nombre_norm_idx on candidatos (lower(nombre_completo));

-- --- Postulaciones públicas (aisladas, sin lectura pública) --------------
create table postulaciones_publicas (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  correo_hash text not null,
  cargo_interes text not null,
  familia_cargo text not null,
  cv_ref text,
  estado estado_postulacion not null default 'PENDIENTE',
  motivo_rechazo text,
  ip_hash text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 days'),
  decided_by text,
  decided_at timestamptz
);
create index postulaciones_estado_idx on postulaciones_publicas (estado);
create index postulaciones_expires_idx on postulaciones_publicas (expires_at);

-- --- Solicitudes internas ------------------------------------------------
create table solicitudes_evaluacion (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid references candidatos (id) on delete set null,
  postulacion_id uuid references postulaciones_publicas (id) on delete set null,
  analista_solicitante text not null,
  reclutador_asignado text not null,
  familia_cargo text not null,
  nombre_cargo text not null,
  ubicacion text not null,
  unidad text,
  ceco text not null,
  origen origen_tipo not null default 'EXTERNO',
  requiere_referencias boolean not null default false,
  referido boolean not null default false,
  aspectos text,
  documento_ref text,
  sharepoint_folder_url text,
  estado estado_flujo_tipo not null default 'Evaluacion_Recibida',
  fecha_solicitud date not null default current_date,
  fecha_entrevista text,
  fecha_envio date,
  timing_dias int,
  categoria categoria_tipo,
  ajuste ajuste_tipo,
  llm_output jsonb,
  error_code text,
  error_detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index solicitudes_estado_idx on solicitudes_evaluacion (estado);
create index solicitudes_familia_idx on solicitudes_evaluacion (familia_cargo);
create index solicitudes_fecha_solicitud_idx on solicitudes_evaluacion (fecha_solicitud);

-- --- Auditoría total -----------------------------------------------------
create table eventos (
  id bigint generated always as identity primary key,
  solicitud_id uuid references solicitudes_evaluacion (id) on delete cascade,
  postulacion_id uuid references postulaciones_publicas (id) on delete cascade,
  from_estado text,
  to_estado text,
  actor text not null,
  payload jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index eventos_solicitud_idx on eventos (solicitud_id);

-- --- Trigger updated_at --------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger solicitudes_updated
before update on solicitudes_evaluacion
for each row execute function set_updated_at();

-- --- RLS: habilitar y denegar por defecto (todas las tablas) -------------
ALTER TABLE familias_cargo_plantillas ENABLE ROW LEVEL SECURITY;
ALTER TABLE estados_flujo ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE postulaciones_publicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitudes_evaluacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos ENABLE ROW LEVEL SECURITY;

-- Sin políticas aquí: por defecto nadie accede vía Data API salvo Service Role.
-- Las políticas de lectura/escritura se aplican en el script de políticas.
