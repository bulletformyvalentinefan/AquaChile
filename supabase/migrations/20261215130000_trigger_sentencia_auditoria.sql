-- Trigger a nivel de SENTENCIA (complementa los triggers a nivel de FILA):
--   FILA      -> usuarios_bloqueo_intentos, evaluaciones_finalizan_solicitud
--   SENTENCIA -> postulaciones_auditoria_sentencia (este archivo)
-- Un trigger de sentencia corre UNA vez por UPDATE, sin importar cuántas filas toque.

create table if not exists public.auditoria_postulaciones (
  id              bigint generated always as identity primary key,
  operacion       text        not null,
  filas_afectadas int         not null,
  ejecutado_en    timestamptz not null default now()
);

alter table public.auditoria_postulaciones enable row level security;

create or replace function public.auditar_postulaciones_sentencia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- `filas_nuevas` es la tabla de transición: todas las filas modificadas por la sentencia.
  insert into public.auditoria_postulaciones (operacion, filas_afectadas)
  select tg_op, count(*) from filas_nuevas;
  return null; -- en triggers de sentencia el valor de retorno se ignora
end;
$$;

drop trigger if exists postulaciones_auditoria_sentencia on public.postulaciones;
create trigger postulaciones_auditoria_sentencia
after update on public.postulaciones
referencing new table as filas_nuevas
for each statement execute function public.auditar_postulaciones_sentencia();
