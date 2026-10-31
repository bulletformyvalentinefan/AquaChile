-- Fija el search_path de la función para evitar resolución mutable de objetos.
create or replace function public.finalizar_solicitud_por_evaluacion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.estado = 'Completada' then
    update public.solicitudes
       set estado = 'Finalizada', actualizado_en = now()
     where id = new.solicitud_id
       and estado <> 'Finalizada';
  end if;
  return new;
end;
$$;
