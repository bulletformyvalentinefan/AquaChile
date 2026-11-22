-- Estado del informe automático generado desde la transcripción de Teams.
alter table public.solicitudes
  add column informe_ia_estado text not null default 'pendiente'
    check (informe_ia_estado in ('pendiente', 'procesando', 'listo', 'error')),
  add column informe_ia_en timestamptz,
  add column sharepoint_folder_path text;
