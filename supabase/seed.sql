-- Datos ficticios de ejemplo (sin PII real). Ejecutar después de schema.sql.
-- Solo inserta si la tabla está vacía, así ejecutarlo dos veces no duplica filas.
do $$
begin
if exists (select 1 from public.solicitudes) then
  raise notice 'La tabla solicitudes ya tiene datos; no se insertó el seed.';
  return;
end if;

insert into public.solicitudes
  (creada_en, reclutador, candidato, origen, familia, cargo, ubicacion, requiere_referencias, ceco, cv_nombre, descriptor_nombre, aspectos, es_referido, estado, fecha_entrevista, fecha_envio, categoria)
values
  ('2026-10-01 10:00+00', 'Camila Muñoz',      'Marcos Fonseca',     'Externo', 'Operativo calificado', 'Operador de máquina',         'Planta Puerto Natales', false, '4501', 'cv.pdf', 'descriptor.pdf', '', false, 'Informe enviado',      '2026-10-02', '2026-10-03', 'Recomendado'),
  ('2026-10-03 09:30+00', 'Belén del Río',     'Ignacia Rivas',      'Interno', 'Profesional B C',      'Ingeniera de procesos',       'Oficina central',       false, '1200', 'cv.pdf', 'descriptor.pdf', '', false, 'Informe enviado',      '2026-10-04', '2026-10-06', 'Recomendado con observaciones'),
  ('2026-10-07 14:00+00', 'Cristóbal Bunster', 'Tomás Alarcón',      'Externo', 'Técnico B C',          'Técnico de mantención',       'Planta Calbuco',        false, '3320', 'cv.pdf', 'descriptor.pdf', '', false, 'Informe enviado',      '2026-10-08', '2026-10-09', 'No recomendado'),
  ('2026-10-14 11:15+00', 'Carolina Hott',     'Josefa Navarro',     'Externo', 'Supervisor A',         'Supervisora de turno',        'Planta Magallanes',     true,  '5110', 'cv.pdf', 'descriptor.pdf', '', false, 'Entrevista realizada', '2026-10-20', null, null),
  ('2026-10-20 08:45+00', 'Daniela Machuca',   'Benjamín Sepúlveda', 'Externo', 'Operativo',            'Operario de planta',          'Planta Calbuco',        false, '3300', 'cv.pdf', 'descriptor.pdf', '', true,  'Entrevista agendada',  '2026-10-30', null, null),
  ('2026-10-24 16:20+00', 'Camila Muñoz',      'Catalina Ortiz',     'Interno', 'Administrativo',       'Asistente de remuneraciones', 'Oficina central',       false, '1050', 'cv.pdf', 'descriptor.pdf', '', false, 'Evaluación recibida',  null, null, null),
  ('2026-10-26 10:05+00', 'Belén del Río',     'Felipe Contreras',   'Externo', 'Jefatura',             'Jefe de producción',          'Planta Magallanes',     false, '5000', 'cv.pdf', 'descriptor.pdf', 'Indagar liderazgo de equipos grandes.', false, 'Evaluación recibida', null, null, null);
end $$;
