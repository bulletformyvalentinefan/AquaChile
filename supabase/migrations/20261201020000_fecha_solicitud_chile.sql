-- La fecha de solicitud debe usar el día de Chile, no el de UTC.
-- Sin esto, una solicitud creada a las 21:00 de Chile queda con la fecha
-- del día siguiente y la carpeta de SharePoint se crea en el mes equivocado.
alter table public.solicitudes
  alter column fecha_solicitud set default ((now() at time zone 'America/Santiago')::date);

-- Corrige las filas creadas en la franja en que UTC ya cambió de día.
update public.solicitudes
set fecha_solicitud = (creado_en at time zone 'America/Santiago')::date
where fecha_solicitud = (creado_en at time zone 'UTC')::date
  and fecha_solicitud <> (creado_en at time zone 'America/Santiago')::date;
