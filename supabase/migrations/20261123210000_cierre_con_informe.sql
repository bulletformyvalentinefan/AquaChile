-- El cierre exige enviar el informe. Completar la evaluación solo deja la
-- solicitud en Entrevista Realizada; el paso a Informe enviado (que envía el
-- correo) es el que finaliza el proceso.
create or replace function public.finalizar_solicitud_por_evaluacion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.estado = 'Completada' then
    update public.solicitudes
       set etapa_planner = 'Entrevista Realizada',
           estado = case when estado = 'Finalizada' then estado else 'En proceso' end,
           actualizado_en = now()
     where id = new.solicitud_id
       and etapa_planner <> 'Informe enviado';
  end if;
  return new;
end;
$$;
