-- Correos transaccionales con Brevo y recordatorios de entrevista.
-- El .ics de la entrevista viaja como adjunto; SEQUENCE sube al reagendar
-- o cancelar para que el calendario del candidato actualice el mismo evento.

alter table public.solicitudes
  add column if not exists ics_sequence integer not null default 0,
  add column if not exists recordatorio_enviado boolean not null default false;
