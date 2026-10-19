-- 0003 · Catálogos, talent pool, postulaciones, solicitudes, evaluación,
-- asignaciones, documentos, auditoría y notificaciones.
-- ============================================================================

-- Catálogo de familias de cargo (14) -----------------------------------------
create table if not exists public.familias_cargo_plantillas (
  id uuid primary key default gen_random_uuid(),
  nombre_familia text not null unique,
  template_excel_id text,
  template_word_id text,
  cell_mapping jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Estados del flujo (espejo del Planner) -------------------------------------
create table if not exists public.estados_flujo (
  id smallint primary key,
  nombre estado_flujo_tipo not null unique,
  orden smallint not null
);

-- Talent pool ----------------------------------------------------------------
create table if not exists public.candidatos (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  nombre_normalizado text generated always as (lower(btrim(nombre_completo))) stored,
  origen origen_tipo not null default 'EXTERNO',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Regla de deduplicación del pool.
create unique index if not exists candidatos_nombre_normalizado_key
  on public.candidatos (nombre_normalizado);

-- Postulaciones públicas -----------------------------------------------------
create table if not exists public.postulaciones_publicas (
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
  consent_at timestamptz not null default now(),
  anonimizada_at timestamptz,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 days'),
  decided_by uuid references public.usuarios (id) on delete set null,
  decided_at timestamptz
);

-- Solicitudes internas -------------------------------------------------------
create table if not exists public.solicitudes_evaluacion (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid references public.candidatos (id) on delete set null,
  postulacion_id uuid references public.postulaciones_publicas (id) on delete set null,
  analista_id uuid not null references public.usuarios (id),
  evaluador_id uuid references public.usuarios (id),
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
  estado estado_flujo_tipo not null default 'Evaluacion_Recibida',
  fecha_solicitud date not null default current_date,
  fecha_entrevista timestamptz,
  fecha_envio date,
  timing_dias int,
  categoria categoria_tipo,
  ajuste ajuste_tipo,
  version int not null default 1,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Asignación evaluador ↔ solicitud ------------------------------------------
create table if not exists public.asignaciones (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes_evaluacion (id) on delete cascade,
  evaluador_id uuid not null references public.usuarios (id) on delete cascade,
  asignado_por uuid references public.usuarios (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (solicitud_id, evaluador_id)
);

-- Evaluación (una por solicitud) --------------------------------------------
create table if not exists public.evaluaciones (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null unique references public.solicitudes_evaluacion (id) on delete cascade,
  evaluador_id uuid not null references public.usuarios (id),
  notas text not null default '',
  competencias jsonb not null default '[]'::jsonb,
  evidencia text not null default '',
  sintesis text not null default '',
  fortalezas text not null default '',
  brechas text not null default '',
  ajuste ajuste_tipo,
  categoria categoria_tipo,
  estado evaluacion_estado not null default 'borrador',
  aprobada_por uuid references public.usuarios (id) on delete set null,
  aprobada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Documentos (metadata; los bytes viven en Storage privado) ------------------
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid references public.solicitudes_evaluacion (id) on delete cascade,
  postulacion_id uuid references public.postulaciones_publicas (id) on delete cascade,
  tipo documento_tipo not null,
  storage_path text not null,
  nombre_original text not null,
  mime text not null,
  bytes bigint not null check (bytes >= 0),
  subido_por uuid references public.usuarios (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (solicitud_id is not null or postulacion_id is not null)
);

-- Auditoría inmutable --------------------------------------------------------
create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  actor_id uuid references public.usuarios (id) on delete set null,
  entidad text not null,
  entidad_id uuid,
  accion text not null,
  solicitud_id uuid references public.solicitudes_evaluacion (id) on delete set null,
  postulacion_id uuid references public.postulaciones_publicas (id) on delete set null,
  from_estado text,
  to_estado text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Notificaciones por destinatario -------------------------------------------
create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  tipo text not null,
  texto text not null,
  solicitud_id uuid references public.solicitudes_evaluacion (id) on delete cascade,
  leida_at timestamptz,
  created_at timestamptz not null default now()
);
