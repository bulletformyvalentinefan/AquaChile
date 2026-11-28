-- Completa el vínculo de postulaciones aceptadas antiguas con su solicitud.
-- El seed anterior creaba la solicitud y el evento de auditoría, pero no
-- guardaba solicitud_id en la postulación.
update public.postulaciones p
set solicitud_id = (
  select s.id
    from public.candidatos c
    join public.solicitudes s on s.candidato_id = c.id
   where lower(c.correo) = lower(p.correo)
     and extensions.unaccent(s.cargo) = extensions.unaccent(p.cargo)
   order by s.creado_en desc
   limit 1
)
where p.estado = 'Aceptada'
  and p.solicitud_id is null
  and exists (
    select 1
      from public.candidatos c
      join public.solicitudes s on s.candidato_id = c.id
     where lower(c.correo) = lower(p.correo)
       and extensions.unaccent(s.cargo) = extensions.unaccent(p.cargo)
  );
