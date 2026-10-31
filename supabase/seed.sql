-- Datos ficticios para demo y pruebas.
-- Solo se ejecuta sobre una base vacía: si existe cualquier registro, aborta.
-- Para recargar: vaciar las tablas de la aplicación y ejecutar este archivo.

do $$
begin
  if exists (select 1 from public.usuarios)
     or exists (select 1 from public.candidatos)
     or exists (select 1 from public.solicitudes)
     or exists (select 1 from public.evaluaciones)
     or exists (select 1 from public.postulaciones) then
    raise exception 'Seed omitido: la base ya contiene datos. Vacía las tablas de demo antes de ejecutarlo.';
  end if;
end;
$$;

begin;

insert into public.usuarios (id, nombre, correo, rol) values
  ('00000000-0000-4000-8000-000000000001', 'Administrador',        'admin@demo.cl',     'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Ana Analista',         'analista@demo.cl',  'analista'),
  ('00000000-0000-4000-8000-000000000003', 'Elena Evaluadora',     'evaluador@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000004', 'Ernesto Evaluador',    'evaluador2@demo.cl','evaluador'),
  ('00000000-0000-4000-8000-000000000005', 'Julia Jefatura',       'jefatura@demo.cl',  'jefatura')
on conflict do nothing;

insert into public.candidatos (id, nombre, correo, telefono, cargo, familia) values
  ('10000000-0000-4000-8000-000000000001', 'Pedro Ficticio',  'pedro.ficticio@correo.test',  '+56 9 1111 1111', 'Operador de planta',       'Operativo'),
  ('10000000-0000-4000-8000-000000000002', 'María Ejemplo',   'maria.ejemplo@correo.test',   '+56 9 2222 2222', 'Ingeniera de procesos',    'Profesional B C'),
  ('10000000-0000-4000-8000-000000000003', 'Lucas Prueba',    'lucas.prueba@correo.test',    '+56 9 3333 3333', 'Técnico de mantención',    'Técnico B C'),
  ('10000000-0000-4000-8000-000000000004', 'Sofía Simulada',  'sofia.simulada@correo.test',  '+56 9 4444 4444', 'Supervisora de turno',     'Supervisor A'),
  ('10000000-0000-4000-8000-000000000005', 'Diego Inventado', 'diego.inventado@correo.test', '+56 9 5555 5555', 'Asistente administrativo', 'Administrativo'),
  ('10000000-0000-4000-8000-000000000006', 'Valeria Demo',    'valeria.demo@correo.test',    '+56 9 6666 6666', 'Jefa de producción',       'Jefatura')
on conflict do nothing;

insert into public.solicitudes (id, candidato_id, cargo, familia, fecha_solicitud, estado, responsable_id, observaciones) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Operador de planta',        'Operativo',       '2026-10-01', 'Finalizada', '00000000-0000-4000-8000-000000000003', 'Evaluación completada sin observaciones.'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Ingeniera de procesos',     'Profesional B C', '2026-10-08', 'Finalizada', '00000000-0000-4000-8000-000000000004', ''),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'Técnico de mantención',     'Técnico B C',     '2026-10-15', 'En proceso', '00000000-0000-4000-8000-000000000003', 'Entrevista agendada.'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'Supervisora de turno',      'Supervisor A',    '2026-10-20', 'En proceso', '00000000-0000-4000-8000-000000000004', ''),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', 'Asistente administrativo',  'Administrativo',  '2026-10-24', 'Pendiente',  null,                                   'Falta asignar responsable.'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', 'Jefa de producción',        'Jefatura',        '2026-10-27', 'Pendiente',  '00000000-0000-4000-8000-000000000003', '')
on conflict do nothing;

insert into public.evaluaciones (id, solicitud_id, fecha_evaluacion, resultado, observaciones, estado) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2026-10-05', 'Recomendado', 'Cumple con el perfil del cargo.', 'Completada'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '2026-10-12', 'Recomendado con observaciones', 'Se sugiere reforzar inducción en seguridad.', 'Completada')
on conflict do nothing;

insert into public.postulaciones (id, nombre, correo, telefono, cargo, familia, mensaje) values
  ('40000000-0000-4000-8000-000000000001', 'Camila Rojas', 'camila.rojas@correo.test', '+56 9 7777 1111', 'Operador/a de planta', 'Operativo', 'Me interesa trabajar en la planta de Puerto Montt.'),
  ('40000000-0000-4000-8000-000000000002', 'Matías Silva', 'matias.silva@correo.test', '+56 9 8888 2222', 'Técnico/a de mantención', 'Técnico B C', 'Tengo experiencia en mantención industrial.')
on conflict do nothing;

commit;
