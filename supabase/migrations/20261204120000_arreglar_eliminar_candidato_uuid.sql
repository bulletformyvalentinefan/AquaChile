-- Corrige el borrado de candidatos: sync_outbox.aggregate_id es text y la
-- función lo comparaba contra un uuid[], lo que abortaba con 42883
-- (operator does not exist: text = uuid). Se castea el arreglo a text[].

create or replace function public.eliminar_candidato(p_id uuid)
returns boolean
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_correo text;
  v_solicitudes uuid[];
  v_postulaciones uuid[];
begin
  select lower(correo) into v_correo
    from public.candidatos where id = p_id;
  if v_correo is null then
    return false;
  end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_solicitudes
    from public.solicitudes where candidato_id = p_id;
  select coalesce(array_agg(id), '{}'::uuid[]) into v_postulaciones
    from public.postulaciones where lower(correo) = v_correo;

  delete from public.sync_outbox
   where aggregate_type = 'solicitud' and aggregate_id = any(v_solicitudes::text[]);
  delete from public.mensajes
   where candidato_id = p_id or solicitud_id = any(v_solicitudes);
  delete from public.acceso_candidato
   where candidato_id = p_id or postulacion_id = any(v_postulaciones);
  delete from public.solicitudes_derecho
   where candidato_id = p_id or postulacion_id = any(v_postulaciones);
  delete from public.postulaciones where id = any(v_postulaciones);
  delete from public.evaluaciones where solicitud_id = any(v_solicitudes);
  delete from public.solicitudes where candidato_id = p_id;
  delete from public.eventos_auditoria
   where (entidad = 'candidato' and entidad_id = p_id)
      or (entidad = 'solicitud' and entidad_id = any(v_solicitudes))
      or (entidad = 'postulacion' and entidad_id = any(v_postulaciones));
  delete from public.candidatos where id = p_id;
  return true;
end;
$$;
