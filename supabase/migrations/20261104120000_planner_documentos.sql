-- Planner: etapa persistente y fecha de entrevista.
alter table public.solicitudes
  add column etapa_planner text not null default 'Evaluación Recibida'
    check (etapa_planner in (
      'Evaluación Recibida',
      'Entrevista Agendada',
      'Entrevista Realizada',
      'Informe enviado'
    )),
  add column fecha_entrevista date;

-- Migra las solicitudes existentes al estado que ya tenían.
update public.solicitudes
   set etapa_planner = case
     when estado = 'Pendiente' then 'Evaluación Recibida'
     when estado = 'Finalizada' then 'Informe enviado'
     else 'Entrevista Agendada'
   end;

create index solicitudes_etapa_planner_idx on public.solicitudes (etapa_planner);

