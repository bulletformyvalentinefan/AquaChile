-- 0001 · Extensiones y tipos base
-- AquaChile MVP funcional. Aplicar en un proyecto de PRUEBAS limpio.
-- Idempotente: los tipos se crean solo si no existen.
-- ============================================================================

create extension if not exists pgcrypto;

do $$ begin
  create type origen_tipo as enum ('EXTERNO', 'INTERNO');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_postulacion as enum ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'EXPIRADA');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_flujo_tipo as enum (
    'Evaluacion_Recibida',
    'Entrevista_Agendada',
    'Entrevista_Realizada',
    'Informe_Enviado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type categoria_tipo as enum (
    'Recomendado',
    'Recomendado con observaciones',
    'No recomendado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type ajuste_tipo as enum ('ALTO', 'MEDIO', 'BAJO');
exception when duplicate_object then null; end $$;

do $$ begin
  create type rol_usuario as enum ('analista', 'evaluador', 'jefatura', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type documento_tipo as enum ('cv', 'descriptor', 'informe', 'entrevista');
exception when duplicate_object then null; end $$;

do $$ begin
  create type evaluacion_estado as enum ('borrador', 'aprobada');
exception when duplicate_object then null; end $$;

-- Trigger reutilizable para updated_at (no es security definer: el llamador
-- necesita EXECUTE, por eso se otorga más abajo).
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
