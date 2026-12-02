-- SOLO LOCAL. No ejecutar contra la base vinculada ni producción.
-- En producción los usuarios se crean con backend/scripts/crear-usuario.mjs.
--
-- Datos sintéticos de alta fidelidad para el entorno de reclutamiento.
-- Reinicia las tablas de la aplicación. No ejecutar sobre datos que quieras conservar.
--
-- Volumen:
--   8 usuarios: admin, analista, jefatura y 5 evaluadores
--   27 cargos con perfil aprobado en las 14 familias
--   9 requisiciones en distintos estados
--   60 procesos: 20 Pendiente, 20 En proceso, 20 Finalizada
--   40 evaluaciones: 20 borradores y 20 completadas
--   100 postulaciones: 60 aceptadas, 20 pendientes y 20 rechazadas
--   20 conversaciones del asistente con 60 mensajes
--
-- Los documentos NO se crean aquí: backend/scripts/cvs-demo.mjs genera los
-- PDF/Excel reales y los sube a SharePoint.

begin;

truncate table
  public.sync_outbox,
  public.eventos_auditoria,
  public.mensajes,
  public.correos_bloqueados,
  public.plantillas_mensaje,
  public.acceso_candidato,
  public.solicitudes_derecho,
  public.conversacion_mensajes,
  public.conversaciones,
  public.asistente_acciones,
  public.documentos,
  public.evaluaciones,
  public.solicitudes,
  public.postulaciones,
  public.candidatos,
  public.requisicion_aprobaciones,
  public.requisiciones,
  public.perfiles_cargo,
  public.cargos,
  public.familias_cargo_plantillas,
  public.graph_subscriptions,
  public.graph_eventos,
  public.usuarios,
  public.familias_cargo,
  public.plantas
restart identity cascade;

-- Cuentas de autenticación antiguas: no se usan con la sesión interna actual.
do $$
begin
  delete from auth.users;
exception when others then
  raise notice 'Sin permisos para limpiar auth.users: %', sqlerrm;
end $$;

-- 1. Usuarios --------------------------------------------------------------
insert into public.usuarios (id, nombre, correo, rol) values
  ('00000000-0000-4000-8000-000000000001', 'Carolina Méndez',   'admin@demo.cl',      'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Ana Morales',       'analista@demo.cl',   'analista'),
  ('00000000-0000-4000-8000-000000000003', 'Elena Rojas',       'evaluador@demo.cl',  'evaluador'),
  ('00000000-0000-4000-8000-000000000004', 'Ernesto Salinas',   'evaluador2@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000005', 'Julia Herrera',     'jefatura@demo.cl',   'jefatura'),
  ('00000000-0000-4000-8000-000000000006', 'Camila Fuentes',    'evaluador3@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000007', 'Rodrigo Paredes',   'evaluador4@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000008', 'Valentina Soto',    'evaluador5@demo.cl', 'evaluador');

-- Contraseña local para todos los usuarios demo: demo1234.
-- Solo aplica al seed local; en producción se usa backend/scripts/crear-usuario.mjs.
update public.usuarios
   set password_hash = 'scrypt$WrUVRGKkJ3FpDy356nrl-A$mM57c0qqn4N6XLw3sP24k0L0ZKjXnEl-fxcK_5xFvj9Ypy0mEIX8hGVPMA1IPNgl0zchxrytxs1PsygARc2W9g'
 where correo like '%@demo.cl';

-- 2. Catálogos -------------------------------------------------------------
insert into public.familias_cargo (nombre) values
  ('Operativo'),
  ('Operativo calificado'),
  ('Operativo calificado AM'),
  ('Administrativo'),
  ('Técnico B C'),
  ('Técnico A'),
  ('Profesional B C'),
  ('Profesional A'),
  ('Profesional B'),
  ('Supervisor A'),
  ('Jefatura'),
  ('Subgerente'),
  ('Gerente'),
  ('Gerente de unidad')
on conflict (nombre) do nothing;

insert into public.plantas (nombre) values
  ('Puerto Montt'),
  ('Puerto Varas'),
  ('Calbuco'),
  ('Chiloé'),
  ('Aysén'),
  ('Oficina central')
on conflict (nombre) do nothing;

-- 3. Preguntas base por familia -------------------------------------------
create temp table seed_preguntas_familia (
  familia   text primary key,
  preguntas jsonb not null
) on commit drop;

insert into seed_preguntas_familia (familia, preguntas) values
  ('Operativo', jsonb_build_array(
    '¿Qué tareas realizabas en tu trabajo anterior y cómo las organizabas?',
    'Cuéntame una situación de riesgo o accidente que hayas visto y cómo se manejó.',
    '¿Cómo trabajas en equipo cuando hay que cumplir un turno exigente?',
    '¿Qué haces si un compañero no cumple con la seguridad del área?',
    '¿Cómo reaccionas ante un cambio de turno o de tarea de último minuto?')),
  ('Operativo calificado', jsonb_build_array(
    '¿Qué equipos o maquinarias has operado y con qué certificaciones cuentas?',
    'Describe un problema técnico que resolviste sin supervisión.',
    '¿Cómo verificas que un equipo quedó en condiciones seguras antes de operar?',
    '¿Qué haces cuando una falla supera tu nivel de conocimiento?',
    'Cuéntame cómo cuidas la calidad en un proceso repetitivo.')),
  ('Operativo calificado AM', jsonb_build_array(
    '¿Qué experiencia tienes en mantenimiento o procesos industriales?',
    'Cuéntame una mantención preventiva que ejecutaste paso a paso.',
    '¿Cómo aplicas los procedimientos de seguridad en trabajos de riesgo?',
    '¿Qué haces si una tarea no se puede completar en el tiempo asignado?',
    '¿Cómo registras y comunicas una anomalía detectada?')),
  ('Administrativo', jsonb_build_array(
    '¿Cómo organizas y priorizas tus tareas cuando tienes varios plazos?',
    'Cuéntame una situación en la que detectaste un error en un documento o proceso.',
    '¿Qué herramientas usas para ordenar información y por qué?',
    '¿Cómo respondes a un requerimiento urgente de una jefatura?',
    '¿Cómo resguardas la confidencialidad de la información que manejas?')),
  ('Técnico B C', jsonb_build_array(
    '¿Qué tareas técnicas realizas con mayor autonomía?',
    'Describe un problema que diagnosticaste y cómo lo resolviste.',
    '¿Cómo usas los procedimientos y manuales técnicos en tu trabajo?',
    '¿Cómo reaccionas ante una falla que afecta la continuidad del proceso?',
    '¿Cómo compartes tu conocimiento técnico con el equipo?')),
  ('Técnico A', jsonb_build_array(
    '¿Qué proyectos técnicos has liderado o ejecutado de principio a fin?',
    'Cuéntame una decisión técnica difícil que tomaste.',
    '¿Cómo evalúas alternativas técnicas antes de decidir?',
    '¿Cómo registras y documentas los cambios que realizas?',
    '¿Cómo capacitarías a un técnico con menos experiencia?')),
  ('Profesional B C', jsonb_build_array(
    '¿Cómo abordas un problema de tu área cuando la información es incompleta?',
    'Cuéntame un proyecto en el que participaste y tu aporte concreto.',
    '¿Cómo priorizas entre lo urgente y lo importante?',
    '¿Cómo manejas un desacuerdo con un colega o jefatura?',
    '¿Qué haces para mantenerte actualizado en tu especialidad?')),
  ('Profesional A', jsonb_build_array(
    '¿Qué resultado profesional del que estés orgulloso puedes describir?',
    'Cuéntame una decisión difícil y cómo fundamentaste tu posición.',
    '¿Cómo mides el impacto de tu trabajo?',
    '¿Cómo lideras una iniciativa sin tener autoridad formal?',
    '¿Cómo trabajas con áreas que tienen prioridades distintas?')),
  ('Profesional B', jsonb_build_array(
    '¿Qué responsabilidades concretas tenías en tu último cargo?',
    'Describe una situación en la que tuviste que influir sin autoridad.',
    '¿Cómo manejas plazos simultáneos y dependencias de otros equipos?',
    '¿Qué haces cuando detectas un error o riesgo en un proceso?',
    '¿Cómo evalúas si una solución funciona en el tiempo?')),
  ('Supervisor A', jsonb_build_array(
    '¿Cómo organizas el trabajo diario de un equipo?',
    'Cuéntame cómo manejaste un conflicto entre colaboradores.',
    '¿Cómo entregas feedback cuando hay bajo desempeño?',
    '¿Cómo aseguras la seguridad y la calidad en tu turno?',
    '¿Qué haces cuando no se cumple un indicador del área?')),
  ('Jefatura', jsonb_build_array(
    '¿Cómo defines objetivos y prioridades para tu equipo?',
    'Cuéntame una decisión de personas que fue difícil y cómo la abordaste.',
    '¿Cómo mides el desempeño y cómo actúas con los resultados?',
    '¿Cómo gestionas a alguien que no está alcanzando la meta?',
    '¿Cómo articulas tu equipo con otras áreas de la empresa?')),
  ('Subgerente', jsonb_build_array(
    '¿Qué resultados de negocio o de operación has logrado liderar?',
    'Cuéntame un cambio importante que impulsaste y cómo lo sostuviste.',
    '¿Cómo decides entre eficiencia y bienestar del equipo?',
    '¿Cómo gestionas un presupuesto o recurso limitado?',
    '¿Cómo construyes relaciones con stakeholders internos y externos?')),
  ('Gerente', jsonb_build_array(
    '¿Cuál es la decisión de negocio más compleja que has tomado?',
    '¿Cómo defines la estrategia de tu área y cómo la aterrizas?',
    'Cuéntame una crisis que tuviste que manejar y el resultado.',
    '¿Cómo desarrollas y retienes talento clave?',
    '¿Cómo equilibras los objetivos de largo plazo con la presión del corto plazo?')),
  ('Gerente de unidad', jsonb_build_array(
    '¿Cómo lideras una unidad con múltiples equipos y prioridades?',
    'Cuéntame un resultado de negocio que hayas sostenido en el tiempo.',
    '¿Cómo tomas decisiones con información parcial y presión de tiempo?',
    '¿Cómo aseguras la continuidad operativa y la seguridad a la vez?',
    '¿Cómo mides el impacto de tu gestión en las personas y el negocio?'));

insert into public.familias_cargo_plantillas (familia, cell_mapping, preguntas)
select familia, '{}'::jsonb, preguntas from seed_preguntas_familia;

-- 4. Cargos ---------------------------------------------------------------
create temp table seed_cargos (
  n       int primary key,
  nombre  text not null,
  familia text not null
) on commit drop;

insert into seed_cargos (n, nombre, familia) values
  (1,  'Operador de planta',              'Operativo'),
  (2,  'Operador de máquina',             'Operativo'),
  (3,  'Operador de grúa',                'Operativo calificado'),
  (4,  'Técnico de cultivo',              'Operativo calificado AM'),
  (5,  'Asistente administrativo',        'Administrativo'),
  (6,  'Encargado de bodega',             'Administrativo'),
  (7,  'Contador general',                'Administrativo'),
  (8,  'Técnico de mantención',           'Técnico B C'),
  (9,  'Asistente de laboratorio',        'Técnico B C'),
  (10, 'Técnico en acuicultura',          'Técnico B C'),
  (11, 'Maestro electricista',            'Técnico A'),
  (12, 'Mecánico industrial',             'Técnico A'),
  (13, 'Ingeniero de procesos',           'Profesional B C'),
  (14, 'Analista de calidad',             'Profesional B C'),
  (15, 'Analista de RRHH',                'Profesional B C'),
  (16, 'Coordinador de Operaciones',      'Profesional B C'),
  (17, 'Coordinador de Logística',        'Profesional B C'),
  (18, 'Biólogo marino',                  'Profesional A'),
  (19, 'Nutricionista',                   'Profesional A'),
  (20, 'Médico veterinario',              'Profesional A'),
  (21, 'Prevención de riesgos',           'Profesional B'),
  (22, 'Supervisor de turno',             'Supervisor A'),
  (23, 'Jefe de producción',              'Jefatura'),
  (24, 'Jefe de logística',               'Jefatura'),
  (25, 'Subgerente de Operaciones',       'Subgerente'),
  (26, 'Gerente de Planta',               'Gerente'),
  (27, 'Gerente de Unidad',               'Gerente de unidad');

insert into public.cargos (id, nombre, familia)
select ('40000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, nombre, familia
from seed_cargos;

create temp table seed_preguntas_coordinador (preguntas jsonb not null) on commit drop;
insert into seed_preguntas_coordinador values (jsonb_build_array(
  'Describe cómo planificas la operación semanal de tu equipo y qué indicadores usas para priorizar.',
  'Cuéntame un conflicto entre colaboradores que hayas mediado y el resultado.',
  '¿Cómo aseguras el cumplimiento de seguridad y calidad cuando la producción está bajo presión?',
  '¿Qué decisiones tomas con información incompleta y cómo mides el resultado?',
  '¿Cómo coordinas con otras áreas cuando los objetivos y plazos chocan?',
  '¿Cómo desarrollas y evalúas a las personas de tu equipo?',
  '¿Qué mejora concreta implementaste en un proceso y cómo la sostuviste en el tiempo?'));

insert into public.perfiles_cargo
  (id, cargo_id, version, estado, descripcion, competencias, tests, preguntas, aprobado_por, aprobado_en)
select
  ('50000000-0000-4000-8000-' || lpad(c.n::text, 12, '0'))::uuid,
  ('40000000-0000-4000-8000-' || lpad(c.n::text, 12, '0'))::uuid,
  1,
  'aprobado',
  'Perfil vigente de ' || c.nombre || '. Define competencias, pruebas y pauta de entrevista para la familia ' || c.familia || '.',
  case
    when c.familia in ('Operativo', 'Operativo calificado', 'Operativo calificado AM') then
      '["Cumplimiento de procedimientos","Seguridad industrial","Trabajo en equipo","Mejora continua"]'::jsonb
    when c.familia in ('Técnico B C', 'Técnico A') then
      '["Diagnóstico técnico","Lectura de procedimientos","Seguridad","Documentación de cambios"]'::jsonb
    when c.familia = 'Administrativo' then
      '["Gestión documental","Excel y ERP","Atención de requerimientos","Confidencialidad"]'::jsonb
    when c.familia in ('Supervisor A', 'Jefatura', 'Subgerente', 'Gerente', 'Gerente de unidad') then
      '["Liderazgo","Gestión de personas","Indicadores","Toma de decisiones","Seguridad"]'::jsonb
    else
      '["Planificación","Análisis de datos","Comunicación","Gestión de stakeholders","Mejora continua"]'::jsonb
  end,
  case
    when c.familia in ('Operativo', 'Operativo calificado', 'Operativo calificado AM', 'Técnico B C', 'Técnico A') then
      '["Entrevista por competencias","Prueba técnica","Cuestionario de seguridad"]'::jsonb
    when c.familia in ('Supervisor A', 'Jefatura', 'Subgerente', 'Gerente', 'Gerente de unidad') then
      '["Entrevista por competencias","Estudio de caso","Cuestionario de liderazgo"]'::jsonb
    else
      '["Entrevista por competencias","Prueba técnica","Cuestionario de valores"]'::jsonb
  end,
  case when c.nombre like 'Coordinador%' then (select preguntas from seed_preguntas_coordinador) else f.preguntas end,
  '00000000-0000-4000-8000-000000000001'::uuid,
  '2026-09-30 12:00:00+00'
from seed_cargos c
join seed_preguntas_familia f using (familia);

-- 5. Requisiciones --------------------------------------------------------
insert into public.requisiciones
  (id, codigo, titulo, planta_id, cargo_id, cargo, familia, headcount, prioridad,
   fecha_requerida, estado, solicitante_id, analista_id, descripcion, filtros, creado_en, actualizado_en)
select
  ('60000000-0000-4000-8000-' || lpad(r.n::text, 12, '0'))::uuid,
  'REQ-2026-' || lpad(r.n::text, 3, '0'),
  r.titulo,
  (select id from public.plantas where nombre = r.planta),
  ('40000000-0000-4000-8000-' || lpad(r.cargo_n::text, 12, '0'))::uuid,
  c.nombre,
  c.familia,
  r.headcount,
  r.prioridad,
  r.fecha_requerida,
  r.estado,
  '00000000-0000-4000-8000-000000000005'::uuid,
  '00000000-0000-4000-8000-000000000002'::uuid,
  r.descripcion,
  case
    when r.n = 1 then '[{"id":"disponibilidad-turnos","pregunta":"¿Tienes disponibilidad para turnos rotativos?","respuestaEsperada":true,"excluyente":true}]'::jsonb
    when r.n = 4 then '[{"id":"experiencia-equipos","pregunta":"¿Has coordinado equipos de al menos 10 personas?","respuestaEsperada":true,"excluyente":false}]'::jsonb
    else '[]'::jsonb
  end,
  timestamptz '2026-08-01 09:00:00+00' + ((r.n - 1) * interval '5 days'),
  timestamptz '2026-08-01 09:00:00+00' + ((r.n - 1) * interval '5 days')
from (values
  (1, 1,  'Operador de planta - Planta Calbuco',        'Calbuco',        'publicada', 'normal', 4, date '2026-10-15', 'Cobertura de turnos rotativos en línea de proceso.'),
  (2, 8,  'Técnico de mantención - Planta Puerto Montt','Puerto Montt',   'publicada', 'alta',   2, date '2026-10-01', 'Mantención preventiva y correctiva de equipos industriales.'),
  (3, 14, 'Analista de calidad - Planta Chiloé',        'Chiloé',         'publicada', 'normal', 2, date '2026-11-01', 'Aseguramiento de calidad y control de procesos.'),
  (4, 16, 'Coordinador de Operaciones - Puerto Montt',  'Puerto Montt',   'publicada', 'alta',   1, date '2026-10-20', 'Coordinación de equipos, indicadores y continuidad operativa.'),
  (5, 23, 'Jefe de producción - Planta Aysén',          'Aysén',          'aprobada',  'alta',   1, date '2026-12-01', 'Liderazgo de producción y cumplimiento de metas.'),
  (6, 22, 'Supervisor de turno - Planta Calbuco',       'Calbuco',        'pendiente', 'normal', 3, date '2026-12-15', 'Supervisión de turno y seguridad del área.'),
  (7, 5,  'Asistente administrativo - Oficina central', 'Oficina central','borrador',  'baja',   1, date '2027-01-15', 'Apoyo administrativo y control documental.'),
  (8, 18, 'Biólogo marino - Centro de cultivo',         'Chiloé',         'cerrada',   'normal', 1, date '2026-09-30', 'Monitoreo ambiental y reportes técnicos.'),
  (9, 15, 'Analista de RRHH - Oficina central',         'Oficina central','aprobada',  'normal', 1, date '2026-11-30', 'Reclutamiento, desarrollo y gestión de personas.')
) as r(n, cargo_n, titulo, planta, estado, prioridad, headcount, fecha_requerida, descripcion)
join seed_cargos c on c.n = r.cargo_n;

-- Datos de publicación de las ofertas visibles en el portal.
update public.requisiciones r
   set ubicacion = coalesce(pl.nombre, '')
  from public.plantas pl
 where pl.id = r.planta_id;

update public.requisiciones r
   set modalidad = o.modalidad,
       funciones = o.funciones,
       requisitos = o.requisitos,
       beneficios = o.beneficios,
       sueldo_rango = o.sueldo,
       fecha_publicacion = case when r.estado = 'publicada' then r.creado_en end
  from (values
    ('REQ-2026-001', 'presencial',
     'Operar la línea de proceso, registrar parámetros de turno y reportar desviaciones al supervisor.',
     'Enseñanza media completa, disponibilidad para turnos rotativos y experiencia previa en planta.',
     'Seguro complementario, casino en planta, transporte de acercamiento y capacitación continua.',
     '$850.000 - $1.100.000 líquido'),
    ('REQ-2026-002', 'presencial',
     'Ejecutar mantención preventiva y correctiva de equipos industriales de la planta.',
     'Título técnico en mecánica o electricidad, 2 años de experiencia y licencia de conducir.',
     'Seguro complementario, bonos de turno, casino y plan de capacitación.',
     '$1.100.000 - $1.400.000 líquido'),
    ('REQ-2026-003', 'hibrida',
     'Asegurar el control de calidad del proceso, auditar registros y liderar acciones correctivas.',
     'Título profesional en química, bioquímica o afín; experiencia en sistemas de calidad.',
     'Seguro complementario, trabajo híbrido, bonos por desempeño y desarrollo profesional.',
     '$1.300.000 - $1.700.000 líquido'),
    ('REQ-2026-004', 'hibrida',
     'Coordinar equipos de operación, monitorear indicadores y asegurar la continuidad operativa.',
     'Título profesional en ingeniería, 5 años de experiencia y manejo de equipos de al menos 10 personas.',
     'Seguro complementario, trabajo híbrido, bono anual y capacitación en liderazgo.',
     '$2.200.000 - $2.800.000 líquido')
  ) as o(codigo, modalidad, funciones, requisitos, beneficios, sueldo)
 where r.codigo = o.codigo;

insert into public.requisicion_aprobaciones (requisicion_id, actor_id, decision, comentario, creado_en)
select ('60000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       '00000000-0000-4000-8000-000000000005'::uuid,
       'aprobada',
       'Requisición validada con la jefatura del área.',
       timestamptz '2026-08-10 10:00:00+00' + ((n - 1) * interval '3 days')
from (values (1), (2), (3), (4), (5), (9)) as a(n);

-- 6. Personas y procesos --------------------------------------------------
create temp table seed_personas (
  pos              int primary key,
  nombre           text not null,
  correo           text not null unique,
  telefono         text not null,
  cargo            text not null,
  familia          text not null,
  estado_solicitud text not null,
  estado_postulacion text not null,
  etapa            text not null,
  responsable      text,
  fecha            date not null,
  entrevista       date,
  obs              text not null
) on commit drop;

insert into seed_personas
select
  i,
  nombres[((i - 1) % 50) + 1] || ' ' || paternos[(((i - 1) / 2) % 50) + 1] || ' ' || maternos[((i * 7) % 50) + 1],
  translate(lower(nombres[((i - 1) % 50) + 1] || '.' || paternos[(((i - 1) / 2) % 50) + 1]), 'áéíóúüñ', 'aeiouun') || '@postulante.test',
  '+56 9 ' || lpad((4000 + i)::text, 4, '0') || ' ' || lpad((7000 + i)::text, 4, '0'),
  c.nombre,
  c.familia,
  case when i <= 20 then 'Pendiente' when i <= 40 then 'En proceso' else 'Finalizada' end,
  case when i <= 60 then 'Aceptada' when i <= 80 then 'Pendiente' else 'Rechazada' end,
  case when i <= 20 then 'Evaluación Recibida'
       when i <= 30 then 'Entrevista Agendada'
       when i <= 40 then 'Entrevista Realizada'
       else 'Informe enviado' end,
  case when i <= 10 then
         (array['evaluador@demo.cl', 'evaluador2@demo.cl', 'evaluador3@demo.cl',
                'evaluador4@demo.cl', 'evaluador5@demo.cl'])[((i - 1) % 5) + 1]
       when i > 20 then
         (array['evaluador@demo.cl', 'evaluador2@demo.cl', 'evaluador3@demo.cl',
                'evaluador4@demo.cl', 'evaluador5@demo.cl'])[((i - 21) % 5) + 1]
       else null end,
  date '2026-01-05' + ((i - 1) * 2),
  case when i <= 20 then null else date '2026-01-05' + ((i - 1) * 2) + 7 end,
  case
    when i <= 10 then 'Postulación recibida y asignada para revisión de antecedentes.'
    when i <= 20 then 'Postulación recibida. Pendiente de asignación de responsable.'
    when i <= 30 then 'Entrevista agendada con el candidato y el evaluador.'
    when i <= 40 then 'Entrevista realizada. Evaluación en elaboración.'
    else 'Evaluación completada. Informe de selección enviado a la jefatura.'
  end
from generate_series(1, 100) as s(i)
join seed_cargos c on c.n = ((i - 1) % 27) + 1
cross join (values (array[
  'Camila','Matías','Valentina','Joaquín','Fernanda','Ignacio','Constanza','Rodrigo','Antonella','Sebastián',
  'Daniela','Felipe','Paula','Andrés','Camilo','Macarena','Nicolás','Javiera','Tomás','Bárbara',
  'Diego','Josefa','Martín','Emilia','Renzo','Antonia','Gaspar','Maite','Benjamín','Florencia',
  'Amanda','Cristóbal','Isidora','Vicente','Trinidad','Alonso','Catalina','Bruno','Martina','Lautaro',
  'Pía','Santiago','Josefina','Maximiliano','Rayén','Agustín','Amparo','León','Elisa','Facundo'
])) as n(nombres)
cross join (values (array[
  'Rojas','Silva','Contreras','Morales','Vargas','Herrera','Guzmán','Paredes','Navarro','Figueroa',
  'Álvarez','Cáceres','Espinoza','Reyes','Salinas','Torres','Vergara','Zúñiga','Molina','Sepúlveda',
  'Castillo','Bravo','Quintana','Riquelme','Olivares','Peña','Araya','Soto','Leal','Cárdenas',
  'Fuentes','Carrasco','Jara','Lagos','Mansilla','Orellana','Sandoval','Valdés','Aguirre','Bustos',
  'Cordero','Díaz','Echeverría','Gallardo','Henríquez','Ibáñez','Jofré','Leiva','Maldonado','Núñez'
])) as p(paternos)
cross join (values (array[
  'Fuentes','Carrasco','Jara','Lagos','Mansilla','Orellana','Sandoval','Valdés','Aguirre','Bustos',
  'Cordero','Díaz','Echeverría','Gallardo','Henríquez','Ibáñez','Jofré','Leiva','Maldonado','Núñez',
  'Ortiz','Pérez','Quezada','Ramírez','Sánchez','Tapia','Urrutia','Valenzuela','Yáñez','Zamora',
  'Acuña','Bórquez','Cárdenas','Delgado','Escobar','Farías','Godoy','Hidalgo','Inostroza','Jiménez',
  'Klein','Larraín','Medina','Muñoz','Ojeda','Poblete','Ramos','Ríos','Sáez','Vera'
])) as m(maternos);

insert into public.candidatos (id, nombre, correo, telefono, cargo, familia, creado_en, actualizado_en)
select
  ('10000000-0000-4000-8000-' || lpad(pos::text, 12, '0'))::uuid,
  nombre, correo, telefono, cargo, familia,
  fecha::timestamp with time zone, fecha::timestamp with time zone
from seed_personas
where pos <= 60;

insert into public.solicitudes
  (id, candidato_id, cargo, familia, fecha_solicitud, estado, responsable_id, observaciones,
   etapa_planner, fecha_entrevista, resultado_proceso, motivo_cierre, cerrada_en, cerrada_por,
   creado_en, actualizado_en)
select
  ('20000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  ('10000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  p.cargo, p.familia, p.fecha, p.estado_solicitud,
  u.id, p.obs, p.etapa, p.entrevista,
  case
    when p.pos <= 40 then null
    when p.pos % 3 = 2 then 'Rechazado'
    when p.pos % 5 = 0 then 'Desistió'
    else 'Contratado'
  end,
  case when p.pos > 40 then 'Resultado registrado en el cierre del proceso.' else null end,
  case when p.pos > 40 then (p.fecha + 21)::timestamp with time zone else null end,
  case when p.pos > 40 then '00000000-0000-4000-8000-000000000002'::uuid else null end,
  p.fecha::timestamp with time zone, p.fecha::timestamp with time zone
from seed_personas p
left join public.usuarios u on u.correo = p.responsable
where p.pos <= 60;

-- 7. Evaluaciones ---------------------------------------------------------
insert into public.evaluaciones (solicitud_id, fecha_evaluacion, resultado, observaciones, competencias, estado, creado_en, actualizado_en)
select
  ('20000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  p.fecha + 14,
  case (p.pos % 3) when 0 then 'Recomendado' when 1 then 'Recomendado con observaciones' else 'No recomendado' end,
  case when p.estado_solicitud = 'Finalizada'
    then 'Entrevista y pruebas aplicadas. Informe de selección enviado a la jefatura.'
    else 'Entrevista realizada. Se está completando el informe de selección.' end,
  jsonb_build_array(
    jsonb_build_object('competencia', 'Seguridad', 'nota', 4, 'evidencia', 'Aplica los controles críticos y detiene la tarea ante un riesgo.'),
    jsonb_build_object('competencia', 'Trabajo en equipo', 'nota', 4, 'evidencia', 'Coordina con otras áreas y deja acuerdos documentados.')
  ),
  case when p.estado_solicitud = 'Finalizada' then 'Completada' else 'Borrador' end,
  (p.fecha + 14)::timestamp with time zone,
  (p.fecha + 14)::timestamp with time zone
from seed_personas p
where p.pos between 21 and 60;

-- 8. Postulaciones --------------------------------------------------------
insert into public.postulaciones
  (id, nombre, correo, telefono, cargo, familia, mensaje, estado, consentimiento_en,
   creado_en, actualizado_en, requisicion_id, fuente, campana, respuestas_filtro, filtro_estado,
   consentimiento_version, motivo_rechazo, solicitud_id)
select
  ('30000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  p.nombre, p.correo, p.telefono, p.cargo, p.familia,
  case
    when p.pos % 4 = 0 then 'Me interesa el cargo y cuento con experiencia en el área. Adjunto mi currículum.'
    when p.pos % 4 = 1 then 'Busco un nuevo desafío profesional y tengo disponibilidad para integrarme.'
    when p.pos % 4 = 2 then 'Resido en la zona y tengo disponibilidad inmediata para turnos.'
    else 'Cuento con experiencia en operaciones y trabajo colaborativo en equipos de alto estándar.'
  end,
  p.estado_postulacion,
  (p.fecha - 6)::timestamp with time zone,
  (p.fecha - 6)::timestamp with time zone,
  (p.fecha - 6)::timestamp with time zone,
  (select r.id from public.requisiciones r where r.cargo = p.cargo and r.estado = 'publicada' limit 1),
  case when p.pos % 3 = 0 then 'linkedin' when p.pos % 3 = 1 then 'google' else 'portal' end,
  case when p.pos % 2 = 0 then 'empleos-2026' else '' end,
  '{}'::jsonb,
  case
    when p.pos % 7 = 0 then 'no_cumple'
    when p.pos % 5 = 0 then 'cumple'
    else 'pendiente'
  end,
  'v1',
  case when p.estado_postulacion = 'Rechazada'
    then 'El perfil no cumple los requisitos mínimos de experiencia para el cargo.'
    else null end,
  case when p.estado_postulacion = 'Aceptada'
    then ('20000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid
    else null end
from seed_personas p;

-- Enlace visible entre postulación aceptada y solicitud creada.
insert into public.eventos_auditoria (actor_id, actor_rol, entidad, entidad_id, accion, datos, creado_en)
select
  '00000000-0000-4000-8000-000000000002'::uuid,
  'analista',
  'postulacion',
  ('30000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  'postulacion_aceptada',
  jsonb_build_object('solicitudId', ('20000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))),
  (p.fecha - 5)::timestamp with time zone
from seed_personas p
where p.pos <= 60;

insert into public.eventos_auditoria (actor_id, actor_rol, entidad, entidad_id, accion, datos, creado_en)
select
  '00000000-0000-4000-8000-000000000002'::uuid,
  'analista',
  'solicitud',
  ('20000000-0000-4000-8000-' || lpad(p.pos::text, 12, '0'))::uuid,
  'solicitud_creada',
  jsonb_build_object('cargo', p.cargo, 'familia', p.familia),
  p.fecha::timestamp with time zone
from seed_personas p
where p.pos <= 60;

-- 9. Conversaciones del asistente ----------------------------------------
create temp table seed_hilos (
  n       int primary key,
  titulo  text not null,
  usuario text not null,
  tipo    text not null,
  pos     int
) on commit drop;

insert into seed_hilos (n, titulo, usuario, tipo, pos) values
  (1,  'Revisión de postulaciones del portal',       'analista@demo.cl',   'general',   null),
  (2,  'Resumen semanal de procesos',                'jefatura@demo.cl',   'general',   null),
  (3,  'Solicitudes sin responsable',                'analista@demo.cl',   'general',   null),
  (4,  'Preparación de entrevistas',                 'evaluador@demo.cl',  'general',   null),
  (5,  'Candidatos recomendados del mes',            'evaluador2@demo.cl', 'general',   null),
  (6,  'Indicadores del panel',                      'admin@demo.cl',      'general',   null),
  (7,  'Documentos de la carpeta',                   'analista@demo.cl',   'solicitud', 43),
  (8,  'Informe de selección listo',                 'evaluador@demo.cl',  'solicitud', 44),
  (9,  'Candidato con CV pendiente',                 'analista@demo.cl',   'solicitud', 45),
  (10, 'Resultado de la evaluación',                 'evaluador2@demo.cl', 'solicitud', 46),
  (11, 'Brechas frente al perfil',                   'evaluador3@demo.cl', 'solicitud', 47),
  (12, 'Preguntas para la entrevista técnica',       'evaluador4@demo.cl', 'solicitud', 48),
  (13, 'Revisión de notas de entrevista',            'evaluador5@demo.cl', 'solicitud', 49),
  (14, 'Carpeta de postulante incompleta',           'analista@demo.cl',   'solicitud', 50),
  (15, 'Prioridades de la semana',                   'jefatura@demo.cl',   'general',   null),
  (16, 'Carga de trabajo por evaluador',             'admin@demo.cl',      'general',   null),
  (17, 'Postulaciones del área técnica',             'analista@demo.cl',   'general',   null),
  (18, 'Cierre de procesos del mes',                 'jefatura@demo.cl',   'general',   null),
  (19, 'Recomendaciones de contratación',            'evaluador3@demo.cl', 'general',   null),
  (20, 'Seguimiento de candidatos en proceso',       'evaluador4@demo.cl', 'general',   null);

insert into public.conversaciones (usuario_id, titulo, contexto_tipo, contexto_id, creado_en, actualizado_en)
select u.id, h.titulo, h.tipo,
       case when h.pos is null then null else ('20000000-0000-4000-8000-' || lpad(h.pos::text, 12, '0'))::uuid end,
       timestamptz '2026-09-01 09:00:00+00' + ((h.n - 1) * interval '1 day'),
       timestamptz '2026-09-01 09:05:00+00' + ((h.n - 1) * interval '1 day')
from seed_hilos h
join public.usuarios u on u.correo = h.usuario;

insert into public.conversacion_mensajes (conversacion_id, rol, texto, creado_en)
select c.id, m.rol, m.texto,
       timestamptz '2026-09-01 09:00:00+00' + ((h.n - 1) * interval '1 day') + ((m.orden - 1) * interval '3 minutes')
from (values
  (1,  'usuario',   '¿Cuántas postulaciones pendientes tenemos hoy?', 1),
  (1,  'asistente', 'Hay 20 postulaciones pendientes. Las más recientes corresponden a cargos técnicos y operativos.', 2),
  (1,  'usuario',   'Perfecto, las reviso durante la mañana.', 3),
  (2,  'usuario',   '¿Cómo cerró la semana en procesos?', 1),
  (2,  'asistente', 'Ingresaron nuevos procesos y 20 postulaciones siguen pendientes de asignación de responsable.', 2),
  (2,  'usuario',   'Gracias, compártelo con el equipo.', 3),
  (3,  'usuario',   '¿Qué solicitudes están sin responsable?', 1),
  (3,  'asistente', 'Las 10 solicitudes pendientes iniciales no tienen responsable. Puedes asignarlas desde la ficha.', 2),
  (3,  'usuario',   'Muéstrame las más antiguas primero.', 3),
  (4,  'usuario',   'Prepara las preguntas para las entrevistas de la semana.', 1),
  (4,  'asistente', 'Preparé preguntas técnicas y conductuales según la familia de cada cargo en proceso.', 2),
  (4,  'usuario',   'Agrega una de trabajo en equipo.', 3),
  (5,  'usuario',   '¿Cuántos candidatos quedaron recomendados?', 1),
  (5,  'asistente', 'La mayoría de las evaluaciones cerradas quedó recomendado o recomendado con observaciones.', 2),
  (5,  'usuario',   'Revisemos los no recomendados.', 3),
  (6,  'usuario',   '¿Qué indicadores muestra el panel hoy?', 1),
  (6,  'asistente', 'Candidatos registrados, solicitudes pendientes, procesos en curso y evaluaciones completadas.', 2),
  (6,  'usuario',   '¿Y las finalizadas del mes?', 3),
  (7,  'usuario',   '¿Qué documentos tiene esta carpeta?', 1),
  (7,  'asistente', 'La carpeta contiene CV, notas de entrevista e informe de selección. Revisa el informe antes de cerrar.', 2),
  (7,  'usuario',   'Lo reviso ahora.', 3),
  (8,  'usuario',   'El informe de selección ya está listo para enviar.', 1),
  (8,  'asistente', 'Al completar la evaluación, el proceso pasa a finalizado y el informe queda en la carpeta.', 2),
  (8,  'usuario',   'Perfecto, lo cierro hoy.', 3),
  (9,  'usuario',   'Este candidato no tiene CV cargado.', 1),
  (9,  'asistente', 'Puedes subir el CV desde la carpeta del proceso; se acepta PDF de hasta 5 MB.', 2),
  (9,  'usuario',   'Lo subo apenas llegue el archivo.', 3),
  (10, 'usuario',   '¿Cuál fue el resultado de la evaluación?', 1),
  (10, 'asistente', 'El resultado está en la sección de evaluación, con las observaciones del evaluador.', 2),
  (10, 'usuario',   'Gracias.', 3),
  (11, 'usuario',   '¿Qué brechas ves frente al cargo?', 1),
  (11, 'asistente', 'Falta evidencia de experiencia en turnos rotativos y en el manejo de indicadores de producción.', 2),
  (11, 'usuario',   'Anótalo para la entrevista final.', 3),
  (12, 'usuario',   'Necesito preguntas técnicas para el cargo.', 1),
  (12, 'asistente', 'Preparé preguntas sobre mantención preventiva, seguridad y trabajo en equipo.', 2),
  (12, 'usuario',   'Súmale una de resolución de problemas.', 3),
  (13, 'usuario',   'Revisa las notas de la entrevista.', 1),
  (13, 'asistente', 'Las notas describen buena comunicación y experiencia previa en planta de proceso.', 2),
  (13, 'usuario',   '¿Algo que objetar?', 3),
  (14, 'usuario',   'La carpeta de este postulante está incompleta.', 1),
  (14, 'asistente', 'Faltan las notas de entrevista. El CV y el informe ya están cargados.', 2),
  (14, 'usuario',   'Aviso al evaluador.', 3),
  (15, 'usuario',   '¿Cuáles son las prioridades de la semana?', 1),
  (15, 'asistente', 'Cerrar las evaluaciones en curso, asignar responsables y revisar las postulaciones nuevas.', 2),
  (15, 'usuario',   'Bien, con eso partimos.', 3),
  (16, 'usuario',   '¿Cómo viene la carga por evaluador?', 1),
  (16, 'asistente', 'Los cinco evaluadores tienen una carga equilibrada de procesos asignados.', 2),
  (16, 'usuario',   'Entonces está bien distribuida.', 3),
  (17, 'usuario',   '¿Cuántas postulaciones son del área técnica?', 1),
  (17, 'asistente', 'La mayor parte corresponde a técnicos de mantención, operadores de planta y cargos de laboratorio.', 2),
  (17, 'usuario',   'Filtra esas para revisarlas primero.', 3),
  (18, 'usuario',   '¿Cómo cerramos el mes?', 1),
  (18, 'asistente', 'Se completaron 20 evaluaciones y quedaron 20 procesos en curso.', 2),
  (18, 'usuario',   'Perfecto, prepara el resumen.', 3),
  (19, 'usuario',   '¿Recomiendas contratar a los candidatos finalizados?', 1),
  (19, 'asistente', 'Los informes marcan recomendado y recomendado con observaciones; revisa los no recomendados caso a caso.', 2),
  (19, 'usuario',   'Revisemos caso a caso.', 3),
  (20, 'usuario',   '¿Cómo van los candidatos en proceso?', 1),
  (20, 'asistente', 'Hay 20 procesos en curso: 10 con entrevista agendada y 10 con entrevista realizada.', 2),
  (20, 'usuario',   'Prioriza las entrevistas agendadas.', 3)
) as m(hilo, rol, texto, orden)
join seed_hilos h on h.n = m.hilo
join public.usuarios u on u.correo = h.usuario
join public.conversaciones c on c.titulo = h.titulo and c.usuario_id = u.id;

commit;
