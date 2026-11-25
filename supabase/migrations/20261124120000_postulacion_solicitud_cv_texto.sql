-- Vincula la postulación a la solicitud creada al aceptarla y conserva el
-- texto extraído del CV público para que Salmi y el informe puedan leerlo.
alter table public.postulaciones
  add column solicitud_id uuid references public.solicitudes (id) on delete set null;

alter table public.postulaciones
  add column cv_texto text;

-- Idempotencia: una solicitud sólo puede ser la solicitada por una postulación.
create unique index if not exists postulaciones_solicitud_id_idx
  on public.postulaciones (solicitud_id) where solicitud_id is not null;
