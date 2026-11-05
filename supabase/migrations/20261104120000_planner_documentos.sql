-- Planner: etapa persistente y fecha de entrevista.
alter table public.solicitudes
  add column etapa_planner text not null default 'Evaluación Recibida'
    check (etapa_planner in (
      'Evaluación Recibida',
      'Entrevista Agendada',
      'Entrevista Realizada',
      'Informe enviado'
    )),
  add column fecha_entrevista date;

-- Migra las solicitudes existentes al estado que ya tenían.
update public.solicitudes
   set etapa_planner = case
     when estado = 'Pendiente' then 'Evaluación Recibida'
     when estado = 'Finalizada' then 'Informe enviado'
     else 'Entrevista Agendada'
   end;

create index solicitudes_etapa_planner_idx on public.solicitudes (etapa_planner);

-- Documentos de una solicitud. El binario vive en la misma base para no
-- depender de un bucket externo todavía.
-- shortcut: bytea hasta definir bucket/Storage; migrar a Supabase Storage
-- cuando exista la política de retención y las credenciales del proyecto.
create table public.documentos (
  id              uuid primary key default gen_random_uuid(),
  solicitud_id    uuid not null references public.solicitudes (id) on delete cascade,
  tipo            text not null check (tipo in ('cv', 'entrevista', 'informe')),
  nombre_original text not null check (char_length(nombre_original) > 0),
  mime            text not null default 'application/octet-stream',
  bytes           integer not null check (bytes > 0 and bytes <= 5242880),
  contenido       bytea not null,
  creado_por      uuid references public.usuarios (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (solicitud_id, tipo)
);

create index documentos_solicitud_idx on public.documentos (solicitud_id);

alter table public.documentos enable row level security;
