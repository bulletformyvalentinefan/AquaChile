-- 0009 · Buckets privados de Storage (REQ-STO-01/02)
-- Los documentos (CV, descriptores, informes) viven en buckets PRIVADOS. Solo
-- la API Go los lee y escribe con la clave secreta, y autoriza cada descarga
-- (GET /api/documentos/{id}/download). No se crean políticas de storage.objects
-- para anon ni authenticated: el navegador nunca accede directo (REQ-STO-04).
-- Idempotente. Requiere revisión de datos (DB-05) antes de aplicar.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('cv', 'cv', false, 5242880, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]),
  ('descriptores', 'descriptores', false, 5242880, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]),
  ('informes', 'informes', false, 10485760, null)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
