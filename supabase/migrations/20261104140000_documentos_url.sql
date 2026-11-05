-- Un documento puede ser un archivo subido (bytea) o un enlace externo (CV
-- recibido en la postulación pública).
alter table public.documentos alter column contenido drop not null;
alter table public.documentos add column url text;
alter table public.documentos drop constraint if exists documentos_bytes_check;
alter table public.documentos add constraint documentos_bytes_check
  check (bytes >= 0 and bytes <= 5242880);
alter table public.documentos add constraint documentos_origen_check
  check ((contenido is not null and url is null) or (contenido is null and url is not null));
alter table public.documentos add constraint documentos_url_check
  check (url is null or url ~ '^https?://');
