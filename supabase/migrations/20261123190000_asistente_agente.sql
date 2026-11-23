-- Agente del asistente: conversaciones de postulaciones, trazas de herramientas
-- y propuestas de acciones que requieren confirmación humana.
alter table public.conversaciones
  drop constraint conversaciones_contexto_check;

alter table public.conversaciones
  add constraint conversaciones_contexto_check check (
    (contexto_tipo = 'general' and contexto_id is null)
    or (contexto_tipo = 'postulaciones' and contexto_id is null)
    or (contexto_tipo in ('solicitud', 'candidato') and contexto_id is not null)
  );

-- Restricción adicional del esquema inicial que solo listaba tres tipos.
alter table public.conversaciones
  drop constraint if exists conversaciones_contexto_tipo_check;

alter table public.conversaciones
  add constraint conversaciones_contexto_tipo_check check (
    contexto_tipo in ('solicitud', 'candidato', 'general', 'postulaciones')
  );

alter table public.conversacion_mensajes
  add column tipo text not null default 'texto'
    check (tipo in ('texto', 'herramienta', 'propuesta', 'resultado', 'error')),
  add column metadata jsonb not null default '{}'::jsonb;

create table public.asistente_acciones (
  id                 uuid primary key default gen_random_uuid(),
  conversacion_id    uuid not null references public.conversaciones (id) on delete cascade,
  usuario_id         uuid not null references public.usuarios (id) on delete cascade,
  herramienta        text not null,
  argumentos         jsonb not null,
  resumen            text not null,
  estado             text not null default 'propuesta'
                     check (estado in ('propuesta', 'cancelada', 'ejecutada', 'error', 'expirada')),
  resultado          jsonb,
  error              text,
  clave_idempotencia text not null unique,
  expira_en          timestamptz not null,
  creado_en          timestamptz not null default now(),
  confirmado_en      timestamptz,
  ejecutado_en       timestamptz
);

create index asistente_acciones_conversacion_idx
  on public.asistente_acciones (conversacion_id, creado_en desc);

create index asistente_acciones_pendientes_idx
  on public.asistente_acciones (usuario_id, estado, expira_en)
  where estado = 'propuesta';

alter table public.asistente_acciones enable row level security;
