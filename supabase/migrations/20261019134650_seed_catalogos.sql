-- 0007 · Seed de catálogos base (sin datos personales)
-- 14 familias de cargo (ERS §4.3) y los 4 estados del Planner.
-- ============================================================================

insert into public.familias_cargo_plantillas (nombre_familia) values
  ('OPERATIVO'),
  ('OPERATIVO CALIFICADO'),
  ('OPERATIVO CALIFICADO AM'),
  ('ADMINISTRATIVO'),
  ('TÉCNICO B C'),
  ('TÉCNICO A'),
  ('PROFESIONAL B C'),
  ('PROFESIONAL A'),
  ('PROFESIONAL B'),
  ('SUPERVISOR A'),
  ('JEFATURA'),
  ('SUBGERENTE'),
  ('GERENTE'),
  ('GERENTE DE UNIDAD')
on conflict (nombre_familia) do nothing;

insert into public.estados_flujo (id, nombre, orden) values
  (1, 'Evaluacion_Recibida', 1),
  (2, 'Entrevista_Agendada', 2),
  (3, 'Entrevista_Realizada', 3),
  (4, 'Informe_Enviado', 4)
on conflict (id) do nothing;
