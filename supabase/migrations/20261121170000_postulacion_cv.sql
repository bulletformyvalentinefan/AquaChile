-- CV recibido como archivo desde el portal público. El binario vive en
-- SharePoint ("Postulaciones pendientes") y cv_url guarda su enlace.
alter table public.postulaciones
  add column cv_nombre  text,
  add column cv_mime    text,
  add column cv_bytes   integer,
  add column cv_item_id text;

alter table public.postulaciones add constraint postulaciones_cv_bytes_check
  check (cv_bytes is null or (cv_bytes > 0 and cv_bytes <= 5242880));
