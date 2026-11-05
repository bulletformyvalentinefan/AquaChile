-- Al completar una evaluación, la solicitud también avanza en el Planner.
create or replace function public.finalizar_solicitud_por_evaluacion()
returns trigger
language plpgsql
as $$
begin
  if new.estado = 'Completada' then
    update public.solicitudes
       set estado = 'Finalizada',
           etapa_planner = 'Informe enviado',
           actualizado_en = now()
     where id = new.solicitud_id
       and (estado <> 'Finalizada' or etapa_planner <> 'Informe enviado');
  end if;
  return new;
end;
$$;
