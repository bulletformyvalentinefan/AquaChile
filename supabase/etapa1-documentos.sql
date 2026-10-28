-- Etapa 1 · Carpeta y documentos automáticos (reemplaza OneDrive/SharePoint).
-- Ejecutar en Supabase → SQL Editor después de schema.sql. Se puede ejecutar más de una vez.

-- Ruta de la carpeta del candidato en el bucket `documentos`.
alter table public.solicitudes add column if not exists carpeta text;

create table if not exists public.documentos (
  id           uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes (id) on delete cascade,
  tipo         text not null check (tipo in ('cv', 'descriptor', 'informe', 'pauta')),
  ruta         text not null unique,
  nombre       text not null,
  bytes        bigint,
  creado_en    timestamptz not null default now(),
  unique (solicitud_id, tipo)
);

create index if not exists documentos_solicitud_idx on public.documentos (solicitud_id);

alter table public.documentos enable row level security;

-- Buckets privados: `documentos` (carpetas de candidatos) y `plantillas` (Excel/Word por familia).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('documentos', 'documentos', false, 5242880, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]),
  ('plantillas', 'plantillas', false, 5242880, null)
on conflict (id) do nothing;

-- SOLO PARA LA DEMO con datos ficticios (igual que en schema.sql): la anon key puede
-- leer y crear documentos, y leer plantillas. No puede borrar ni sobrescribir archivos.
-- Antes de usar datos reales, restringir a usuarios autenticados del equipo (Supabase Auth).
drop policy if exists "demo documentos lectura" on public.documentos;
drop policy if exists "demo documentos insercion" on public.documentos;
create policy "demo documentos lectura"   on public.documentos for select to anon using (true);
create policy "demo documentos insercion" on public.documentos for insert to anon with check (true);

drop policy if exists "demo storage documentos lectura" on storage.objects;
drop policy if exists "demo storage documentos subida" on storage.objects;
drop policy if exists "demo storage plantillas lectura" on storage.objects;
create policy "demo storage documentos lectura" on storage.objects for select to anon using (bucket_id = 'documentos');
create policy "demo storage documentos subida"  on storage.objects for insert to anon with check (bucket_id = 'documentos');
create policy "demo storage plantillas lectura" on storage.objects for select to anon using (bucket_id = 'plantillas');
