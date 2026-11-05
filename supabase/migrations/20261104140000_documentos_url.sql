-- Un documento puede ser un archivo subido (bytea) o un enlace externo (CV
-- recibido en la postulación pública).
alter table public.documentos alter column contenido drop not null;
alter table public.documentos add column url text;
alter table public.documentos drop constraint if exists documentos_bytes_check;
