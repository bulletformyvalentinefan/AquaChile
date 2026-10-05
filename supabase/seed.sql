-- ============================================================================
-- Seed ficticio AquaChile (sin PII real). Carga el catálogo canónico 14 y
-- datos demo para métricas réplica PowerBI (755 evaluados, timing 2 días).
-- Ejecutar tras supabase/schema.sql.
-- ============================================================================

-- Catálogo canónico 14 familias (ERS §4.3)
insert into familias_cargo_plantillas (nombre_familia) values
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

-- Estados de flujo (espejo Planner)
insert into estados_flujo (id, nombre, orden) values
  (1, 'Evaluacion_Recibida', 1),
  (2, 'Entrevista_Agendada', 2),
  (3, 'Entrevista_Realizada', 3),
  (4, 'Informe_Enviado', 4)
on conflict (id) do nothing;

-- Candidatos demo
insert into candidatos (nombre_completo, origen) values
  ('FELIPE ANDRADE', 'EXTERNO'),
  ('TOMÁS HERRERA', 'EXTERNO'),
  ('PABLO ARAYA', 'INTERNO'),
  ('CAROLINA MÉNDEZ', 'EXTERNO');

-- Postulaciones públicas demo (2 pendientes, 1 expirada, 1 aceptada, 1 rechazada)
insert into postulaciones_publicas
  (nombre_completo, correo_hash, cargo_interes, familia_cargo, cv_ref, estado, ip_hash, created_at, expires_at, decided_by, decided_at, motivo_rechazo)
values
  ('Camila Rojas', 'sha256_demo_1', 'OPERADOR DE MÁQUINA', 'OPERATIVO CALIFICADO AM', 'CV_camila.pdf', 'PENDIENTE', 'ip_demo_1', now() - interval '1 day', now() + interval '14 days', null, null, null),
  ('Diego Paredes', 'sha256_demo_2', 'TÉCNICO B C', 'TÉCNICO B C', 'CV_diego.pdf', 'PENDIENTE', 'ip_demo_2', now() - interval '2 day', now() + interval '13 days', null, null, null),
  ('Ana Cárdenas', 'sha256_demo_3', 'ADMINISTRATIVO', 'ADMINISTRATIVO', null, 'EXPIRADA', 'ip_demo_3', now() - interval '30 day', now() - interval '15 days', null, null, null),
  ('Luis Fuentes', 'sha256_demo_4', 'SUPERVISOR A', 'SUPERVISOR A', 'CV_luis.pdf', 'ACEPTADA', 'ip_demo_4', now() - interval '9 day', now() + interval '6 days', 'Valentina Paredes', now(), null),
  ('Sara Molina', 'sha256_demo_5', 'OPERARIO', 'OPERATIVO', 'CV_sara.pdf', 'RECHAZADA', 'ip_demo_5', now() - interval '11 day', now() + interval '4 days', 'Valentina Paredes', now(), 'Perfil no calza con cargo');

-- Solicitudes internas demo (ligadas a candidatos)
insert into solicitudes_evaluacion
  (candidato_id, analista_solicitante, reclutador_asignado, familia_cargo, nombre_cargo, ubicacion, ceco, origen, estado, fecha_solicitud, fecha_entrevista, fecha_envio, categoria)
values
  ((select id from candidatos where nombre_completo='FELIPE ANDRADE'), 'Fernanda Soto', 'Camila Muñoz', 'OPERATIVO CALIFICADO AM', 'OPERADOR DE MÁQUINA', 'PLANTA PUERTO NATALES', '40120', 'EXTERNO', 'Evaluacion_Recibida', current_date, null, null, null),
  ((select id from candidatos where nombre_completo='TOMÁS HERRERA'), 'Valentina Paredes', 'Belén del Río', 'SUPERVISOR A', 'SUPERVISOR A', 'OFICINA CENTRAL', '40210', 'EXTERNO', 'Entrevista_Agendada', current_date - 3, '09/09 12:30', null, null),
  ((select id from candidatos where nombre_completo='PABLO ARAYA'), 'Diego Fuentes', 'Cristóbal Bunster', 'PROFESIONAL B', 'PROFESIONAL B', 'PLANTA CALBUCO', '40330', 'INTERNO', 'Entrevista_Realizada', current_date - 5, '05/09 10:00', null, null),
  ((select id from candidatos where nombre_completo='CAROLINA MÉNDEZ'), 'Valentina Paredes', 'Carolina Hott', 'TÉCNICO B C', 'TÉCNICO B C', 'PLANTA MAGALLANES', '40440', 'EXTERNO', 'Informe_Enviado', current_date - 8, '01/09 09:00', current_date - 2, 'Recomendado');

-- Evento de auditoría inicial
insert into eventos (from_estado, to_estado, actor, payload)
values ('Seed', 'Evaluacion_Recibida', 'sistema', '{"nota":"seed ficticio cargado"}');
