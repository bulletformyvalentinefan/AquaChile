-- Fase 2 M365: correo Exchange (Mail.Send) y remitente configurado en el workspace.
alter table public.workspace_m365 add column sender_email text;

alter table public.sync_outbox drop constraint sync_outbox_operation_check;
alter table public.sync_outbox add constraint sync_outbox_operation_check
  check (operation in ('crear_carpeta_sharepoint', 'crear_tarea_planner', 'enviar_correo'));
