-- Fase 2/3: reunión de Teams, transcripción y plantillas de informe por familia.
alter table public.solicitudes
  add column hora_entrevista time,
  add column teams_meeting_id text,
  add column join_web_url text,
  add column transcript_status text not null default 'pendiente'
    check (transcript_status in ('pendiente', 'disponible', 'error')),
  add column transcript_url text;

create table public.familias_cargo_plantillas (
  familia               text primary key,
  template_excel_item_id text,
  template_word_item_id  text,
  cell_mapping          jsonb not null default '{}'::jsonb,
  preguntas             jsonb not null default '[]'::jsonb,
  actualizado_en        timestamptz not null default now()
);

alter table public.familias_cargo_plantillas enable row level security;

alter table public.sync_outbox drop constraint sync_outbox_operation_check;
alter table public.sync_outbox add constraint sync_outbox_operation_check
  check (operation in (
    'crear_carpeta_sharepoint',
    'crear_tarea_planner',
    'enviar_correo',
    'procesar_transcripcion',
    'generar_informe'
  ));
