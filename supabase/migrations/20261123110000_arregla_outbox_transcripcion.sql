-- Permite las operaciones nuevas del outbox y los IDs de Graph como texto.
alter table public.sync_outbox
  alter column aggregate_id type text;

alter table public.sync_outbox drop constraint sync_outbox_operation_check;
alter table public.sync_outbox add constraint sync_outbox_operation_check
  check (operation in (
    'crear_carpeta_sharepoint',
    'crear_tarea_planner',
    'mover_cv',
    'agendar_entrevista',
    'enviar_correo',
    'procesar_transcripcion',
    'generar_informe'
  ));

-- Nuevo estado cuando la reunión terminó y nunca hubo transcripción.
alter table public.solicitudes drop constraint solicitudes_transcript_status_check;
alter table public.solicitudes add constraint solicitudes_transcript_status_check
  check (transcript_status in ('pendiente', 'disponible', 'error', 'sin_transcripcion'));
