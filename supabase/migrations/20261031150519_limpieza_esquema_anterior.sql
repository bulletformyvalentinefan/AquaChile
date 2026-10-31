-- Limpieza de objetos que quedaron del esquema anterior.
-- No toca las tablas ni los datos del modelo actual.

drop table if exists public.notificaciones cascade;
drop table if exists public.eventos cascade;
drop table if exists public.asignaciones cascade;
drop table if exists public.documentos cascade;
drop table if exists public.solicitudes_evaluacion cascade;
drop table if exists public.postulaciones_publicas cascade;
drop table if exists public.familias_cargo_plantillas cascade;
drop table if exists public.estados_flujo cascade;

do $$
declare
  firma regprocedure;
begin
  for firma in
    select p.oid::regprocedure
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'puede_editar_solicitud',
         'puede_ver_solicitud',
         'purgar_postulaciones',
         'rol_actual',
         'set_updated_at',
         'tiene_rol'
       )
  loop
    execute format('drop function if exists %s', firma);
  end loop;
end;
$$;

drop type if exists public.ajuste_tipo;
drop type if exists public.categoria_tipo;
drop type if exists public.documento_tipo;
drop type if exists public.estado_flujo_tipo;
drop type if exists public.estado_postulacion;
drop type if exists public.evaluacion_estado;
drop type if exists public.origen_tipo;
drop type if exists public.rol_usuario;
