-- Búsquedas parciales ILIKE en listados paginados.
create extension if not exists pg_trgm with schema extensions;

create index if not exists candidatos_nombre_trgm_idx
  on public.candidatos using gin (nombre extensions.gin_trgm_ops);
create index if not exists candidatos_correo_trgm_idx
  on public.candidatos using gin (correo extensions.gin_trgm_ops);
create index if not exists solicitudes_cargo_trgm_idx
  on public.solicitudes using gin (cargo extensions.gin_trgm_ops);
