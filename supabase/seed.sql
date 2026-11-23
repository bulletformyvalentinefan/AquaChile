-- Datos ficticios completos. Reinicia la base de demo desde cero.
-- ¡Ojo! Vacía las tablas de la aplicación antes de cargar. No ejecutar sobre
-- datos que quieras conservar.
--
-- Volumen:
--   8 usuarios (admin, analista, jefatura y 5 evaluadores)
--   60 candidatos y 60 solicitudes: 20 Pendiente, 20 En proceso, 20 Finalizada
--   40 evaluaciones: 20 borradores y 20 completadas
--   180 documentos: CV, entrevista e informe por solicitud
--   60 postulaciones: 20 Pendiente, 20 Aceptada, 20 Rechazada
--   20 conversaciones del asistente con 60 mensajes
--
-- Los documentos son solo metadatos de relleno; el binario se carga desde la
-- app cuando el workspace M365 está configurado.

begin;

truncate table
  public.sync_outbox,
  public.conversacion_mensajes,
  public.conversaciones,
  public.documentos,
  public.evaluaciones,
  public.solicitudes,
  public.postulaciones,
  public.candidatos,
  public.usuarios
restart identity cascade;

-- 1. Usuarios -------------------------------------------------------------
insert into public.usuarios (id, nombre, correo, rol) values
  ('00000000-0000-4000-8000-000000000001', 'Administrador',   'admin@demo.cl',      'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Ana Morales',     'analista@demo.cl',   'analista'),
  ('00000000-0000-4000-8000-000000000003', 'Elena Rojas',     'evaluador@demo.cl',  'evaluador'),
  ('00000000-0000-4000-8000-000000000004', 'Ernesto Salinas', 'evaluador2@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000005', 'Julia Herrera',   'jefatura@demo.cl',   'jefatura'),
  ('00000000-0000-4000-8000-000000000006', 'Camila Fuentes',  'evaluador3@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000007', 'Rodrigo Paredes', 'evaluador4@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000008', 'Valentina Soto',  'evaluador5@demo.cl', 'evaluador');

-- 2. Nombres base para generar personas -----------------------------------
create temp table seed_nombres (
  pos int primary key,
  nom text not null,
  ap1 text not null,
  ap2 text not null
) on commit drop;

insert into seed_nombres (pos, nom, ap1, ap2) values
  (1,  'Camila',      'Rojas',      'Fuentes'),
  (2,  'Matías',      'Silva',      'Carrasco'),
  (3,  'Valentina',   'Contreras',  'Jara'),
  (4,  'Joaquín',     'Morales',    'Lagos'),
  (5,  'Fernanda',    'Vargas',     'Mansilla'),
  (6,  'Ignacio',     'Herrera',    'Orellana'),
  (7,  'Constanza',   'Guzmán',     'Sandoval'),
  (8,  'Rodrigo',     'Paredes',    'Valdés'),
  (9,  'Antonella',   'Navarro',    'Aguirre'),
  (10, 'Sebastián',   'Figueroa',   'Bustos'),
  (11, 'Daniela',     'Álvarez',    'Cordero'),
  (12, 'Felipe',      'Cáceres',    'Díaz'),
  (13, 'Paula',       'Espinoza',   'Echeverría'),
  (14, 'Andrés',      'Reyes',      'Gallardo'),
  (15, 'Camilo',      'Salinas',    'Henríquez'),
  (16, 'Macarena',    'Torres',     'Ibáñez'),
  (17, 'Nicolás',     'Vergara',    'Jofré'),
  (18, 'Javiera',     'Zúñiga',     'Leiva'),
  (19, 'Tomás',       'Molina',     'Maldonado'),
  (20, 'Bárbara',     'Sepúlveda',  'Núñez'),
  (21, 'Diego',       'Castillo',   'Ortiz'),
  (22, 'Josefa',      'Bravo',      'Pérez'),
  (23, 'Martín',      'Quintana',   'Quezada'),
  (24, 'Emilia',      'Riquelme',   'Ramírez'),
  (25, 'Renzo',       'Olivares',   'Sánchez'),
  (26, 'Antonia',     'Peña',       'Tapia'),
  (27, 'Gaspar',      'Araya',      'Urrutia'),
  (28, 'Maite',       'Soto',       'Valenzuela'),
  (29, 'Benjamín',    'Leal',       'Yáñez'),
  (30, 'Florencia',   'Cárdenas',   'Zamora');

-- 3. Personas y solicitudes -----------------------------------------------
create temp table seed_personas (
  n            int primary key,
  nombre       text not null,
  correo       text not null unique,
  telefono     text not null,
  cargo        text not null,
  familia      text not null,
  estado       text not null,
  fecha        date not null,
  etapa        text not null,
  responsable  text,
  entrevista   date,
  obs          text not null
) on commit drop;

insert into seed_personas
  (n, nombre, correo, telefono, cargo, familia, estado, fecha, etapa, responsable, entrevista, obs)
select
  i,
  n1.nom || ' ' || n1.ap1 || ' ' || n2.ap2,
  translate(lower(n1.nom || '.' || n1.ap1 || '.' || n2.ap2), 'áéíóúüñ', 'aeiouun') || '@correo.test',
  '+56 9 ' || lpad((4000 + i)::text, 4, '0') || ' ' || lpad((7000 + i)::text, 4, '0'),
  (array['Operador de planta', 'Técnico de mantención', 'Asistente administrativo', 'Ingeniero de procesos',
          'Supervisor de turno', 'Analista de calidad', 'Jefe de producción', 'Prevención de riesgos',
          'Maestro electricista', 'Contador general', 'Operador de grúa', 'Técnico en acuicultura',
          'Biólogo marino', 'Encargado de bodega', 'Analista de RRHH', 'Mecánico industrial',
          'Electricista de turno', 'Nutricionista', 'Médico veterinario', 'Jefe de logística'])[((i - 1) % 20) + 1],
  (array['Operativo', 'Técnico B C', 'Administrativo', 'Profesional B C', 'Supervisor A',
          'Profesional A', 'Jefatura', 'Profesional B', 'Técnico A', 'Profesional A',
          'Operativo calificado', 'Técnico B C', 'Profesional B C', 'Administrativo', 'Profesional B C',
          'Técnico A', 'Técnico B C', 'Profesional B', 'Profesional A', 'Jefatura'])[((i - 1) % 20) + 1],
  case when i <= 20 then 'Pendiente' when i <= 40 then 'En proceso' else 'Finalizada' end,
  date '2026-01-05' + ((i - 1) * 5),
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
  case when i <= 20 then null else date '2026-01-05' + ((i - 1) * 5) + 7 end,
  case when i <= 10 then 'Ingresó por el portal y quedó preasignada al evaluador.'
       when i <= 20 then 'Ingresó por el portal. Falta asignar responsable.'
       when i <= 30 then 'Entrevista agendada con el candidato.'
       when i <= 40 then 'Entrevista realizada; evaluación en borrador.'
       else 'Evaluación completada. Informe enviado a la jefatura.' end
from generate_series(1, 60) as s(i)
join seed_nombres n1 on n1.pos = ((i - 1) % 30) + 1
join seed_nombres n2 on n2.pos = (((i - 1) + ((i - 1) / 30) * 7) % 30) + 1;

insert into public.candidatos (nombre, correo, telefono, cargo, familia)
select nombre, correo, telefono, cargo, familia from seed_personas;

insert into public.solicitudes
  (candidato_id, cargo, familia, fecha_solicitud, estado, responsable_id, observaciones, etapa_planner, fecha_entrevista)
select c.id, p.cargo, p.familia, p.fecha, p.estado, u.id, p.obs, p.etapa, p.entrevista
from seed_personas p
join public.candidatos c on c.correo = p.correo
left join public.usuarios u on u.correo = p.responsable;

-- Borrador para las que siguen en curso y completada para las finalizadas.
insert into public.evaluaciones (solicitud_id, fecha_evaluacion, resultado, observaciones, estado)
select s.id,
       p.fecha + 14,
       case (p.n % 3)
         when 0 then 'Recomendado'
         when 1 then 'Recomendado con observaciones'
         else 'No recomendado'
       end,
       case when p.estado = 'Finalizada'
         then 'Entrevista y pruebas aplicadas. Informe de selección enviado a la jefatura.'
         else 'Entrevista realizada. Se está completando el informe de selección.' end,
       case when p.estado = 'Finalizada' then 'Completada' else 'Borrador' end
from seed_personas p
join public.candidatos c on c.correo = p.correo
join public.solicitudes s on s.candidato_id = c.id
where p.estado <> 'Pendiente';

-- Tres documentos por solicitud: CV, entrevista e informe.
-- Postgres guarda metadatos; el enlace es ficticio porque el binario vive en SharePoint.
insert into public.documentos
  (solicitud_id, tipo, nombre_original, mime, bytes, url, texto_extraido, creado_por)
select s.id, t.tipo,
       t.prefijo || ' - ' || p.nombre || t.ext,
       t.mime,
       case t.tipo
         when 'cv' then 180000 + (p.n * 1377) % 240000
         when 'entrevista' then 28000 + (p.n * 613) % 60000
         else 55000 + (p.n * 829) % 90000
       end,
       'https://example.invalid/documentos/' || s.id || '/' || t.tipo || t.ext,
       t.texto || ' Postulante: ' || p.nombre || ' — ' || p.cargo || '.',
       (select id from public.usuarios where correo = 'admin@demo.cl')
from seed_personas p
join public.candidatos c on c.correo = p.correo
join public.solicitudes s on s.candidato_id = c.id
cross join (values
  ('cv',         'CV',                    '.pdf',  'application/pdf',
   'Currículum con experiencia, formación y referencias laborales.'),
  ('entrevista', 'Entrevista',            '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
   'Notas de la entrevista por competencias y respuestas técnicas.'),
  ('informe',    'Informe de selección',  '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
   'Informe con escalas por cargo, resultados y recomendación final.')
) as t(tipo, prefijo, ext, mime, texto);

-- 4. Postulaciones del portal ---------------------------------------------
insert into public.postulaciones
  (nombre, correo, telefono, cargo, familia, mensaje, estado, cv_url, consentimiento_en, creado_en)
select
  p1.nom || ' ' || p2.ap1 || ' ' || p3.ap2,
  translate(lower(p1.nom || '.' || p2.ap1 || '.' || p3.ap2), 'áéíóúüñ', 'aeiouun') || '@correo.test',
  '+56 9 ' || lpad((5000 + i)::text, 4, '0') || ' ' || lpad((8000 + i)::text, 4, '0'),
  (array['Operador de planta', 'Técnico de mantención', 'Asistente administrativo', 'Ingeniero de procesos',
          'Supervisor de turno', 'Analista de calidad', 'Jefe de producción', 'Prevención de riesgos',
          'Maestro electricista', 'Contador general', 'Operador de grúa', 'Técnico en acuicultura',
          'Biólogo marino', 'Encargado de bodega', 'Analista de RRHH', 'Mecánico industrial',
          'Electricista de turno', 'Nutricionista', 'Médico veterinario', 'Jefe de logística'])[((i - 1) % 20) + 1],
  (array['Operativo', 'Técnico B C', 'Administrativo', 'Profesional B C', 'Supervisor A',
          'Profesional A', 'Jefatura', 'Profesional B', 'Técnico A', 'Profesional A',
          'Operativo calificado', 'Técnico B C', 'Profesional B C', 'Administrativo', 'Profesional B C',
          'Técnico A', 'Técnico B C', 'Profesional B', 'Profesional A', 'Jefatura'])[((i - 1) % 20) + 1],
  case (i % 4)
    when 0 then 'Me interesa el cargo y tengo experiencia en el área. Adjunto mi currículum.'
    when 1 then 'Busco un nuevo desafío profesional. Quedo atento a una entrevista.'
    when 2 then 'Vivo en Puerto Montt y tengo disponibilidad inmediata.'
    else 'Cuento con experiencia en plantas de proceso y turnos rotativos.'
  end,
  case when i <= 20 then 'Pendiente' when i <= 40 then 'Aceptada' else 'Rechazada' end,
  null,
  now() - ((i * 2) || ' days')::interval,
  now() - ((i * 2) || ' days')::interval
from generate_series(1, 60) as s(i)
join seed_nombres p1 on p1.pos = ((i + 6) % 30) + 1
join seed_nombres p2 on p2.pos = ((i + 17) % 30) + 1
join seed_nombres p3 on p3.pos = (((i + 6) + ((i - 1) / 30) * 11) % 30) + 1;

-- 5. Conversaciones del asistente -----------------------------------------
create temp table seed_procesos as
select id, row_number() over (order by fecha_solicitud, id) as rn
from public.solicitudes
where estado = 'En proceso';

create temp table seed_hilos (
  n int primary key,
  titulo text not null,
  usuario text not null,
  tipo text not null,
  rn int
) on commit drop;

insert into seed_hilos (n, titulo, usuario, tipo, rn) values
  (1,  'Revisión de postulaciones del portal', 'analista@demo.cl',   'general',   null),
  (2,  'Resumen semanal de solicitudes',       'jefatura@demo.cl',   'general',   null),
  (3,  'Solicitudes sin responsable',          'analista@demo.cl',   'general',   null),
  (4,  'Preparación de entrevistas',           'evaluador@demo.cl',  'general',   null),
  (5,  'Candidatos recomendados del mes',      'evaluador2@demo.cl', 'general',   null),
  (6,  'Indicadores del panel',                'admin@demo.cl',      'general',   null),
  (7,  'Documentos pendientes de la carpeta',  'analista@demo.cl',   'solicitud', 1),
  (8,  'Informe de selección listo',           'evaluador@demo.cl',  'solicitud', 2),
  (9,  'Candidato sin CV cargado',             'analista@demo.cl',   'solicitud', 3),
  (10, 'Resultado de la evaluación',           'evaluador2@demo.cl', 'solicitud', 4),
  (11, 'Brechas del candidato',                'evaluador3@demo.cl', 'solicitud', 5),
  (12, 'Preguntas para la entrevista técnica', 'evaluador4@demo.cl', 'solicitud', 6),
  (13, 'Revisión de notas de entrevista',      'evaluador5@demo.cl', 'solicitud', 7),
  (14, 'Carpeta de postulante incompleta',     'analista@demo.cl',   'solicitud', 8),
  (15, 'Prioridades de la semana',             'jefatura@demo.cl',   'general',   null),
  (16, 'Carga de trabajo por evaluador',       'admin@demo.cl',      'general',   null),
  (17, 'Postulaciones del área técnica',       'analista@demo.cl',   'general',   null),
  (18, 'Cierre de procesos del mes',           'jefatura@demo.cl',   'general',   null),
  (19, 'Recomendaciones de contratación',      'evaluador3@demo.cl', 'general',   null),
  (20, 'Seguimiento de candidatos en proceso', 'evaluador4@demo.cl', 'general',   null);

insert into public.conversaciones (usuario_id, titulo, contexto_tipo, contexto_id)
select u.id, h.titulo, h.tipo,
       case when h.rn is null then null else (select p.id from seed_procesos p where p.rn = h.rn) end
from seed_hilos h
join public.usuarios u on u.correo = h.usuario;

-- `orden` 1 es el mensaje más antiguo: así el hilo se lee pregunta → respuesta.
insert into public.conversacion_mensajes (conversacion_id, rol, texto, creado_en)
select c.id, m.rol, m.texto, now() - (((4 - m.orden) * 7) || ' minutes')::interval
from (values
  (1,  'usuario',   '¿Cuántas postulaciones pendientes tenemos hoy?', 1),
  (1,  'asistente', 'Hay 20 postulaciones pendientes en la bandeja. Las más recientes son del área técnica.', 2),
  (1,  'usuario',   'Perfecto, las reviso esta tarde.', 3),
  (2,  'usuario',   '¿Cómo cerró la semana en solicitudes?', 1),
  (2,  'asistente', 'Ingresaron 12 solicitudes nuevas y 20 quedaron pendientes de asignar responsable.', 2),
  (2,  'usuario',   'Gracias, compártelo con el equipo.', 3),
  (3,  'usuario',   '¿Qué solicitudes están sin responsable?', 1),
  (3,  'asistente', 'Las solicitudes pendientes sin responsable son 10. Puedes asignarlas desde la ficha.', 2),
  (3,  'usuario',   'Muéstrame las más antiguas primero.', 3),
  (4,  'usuario',   'Prepara las preguntas para las entrevistas de la semana.', 1),
  (4,  'asistente', 'Preparé ocho preguntas técnicas y cuatro conductuales para los cargos en proceso.', 2),
  (4,  'usuario',   'Agrega una de trabajo en equipo.', 3),
  (5,  'usuario',   '¿Cuántos candidatos quedaron recomendados?', 1),
  (5,  'asistente', 'De las evaluaciones cerradas, la mayoría quedó recomendado o recomendado con observaciones.', 2),
  (5,  'usuario',   'Revisemos los no recomendados.', 3),
  (6,  'usuario',   '¿Qué indicadores muestra el panel hoy?', 1),
  (6,  'asistente', 'Candidatos registrados, solicitudes pendientes, en proceso y evaluaciones completadas.', 2),
  (6,  'usuario',   '¿Y las finalizadas del mes?', 3),
  (7,  'usuario',   '¿Qué documentos faltan en esta carpeta?', 1),
  (7,  'asistente', 'La carpeta tiene CV, notas de entrevista e informe de selección. Revisa el informe antes de cerrar.', 2),
  (7,  'usuario',   'Lo reviso ahora.', 3),
  (8,  'usuario',   'El informe de selección ya está listo para enviar.', 1),
  (8,  'asistente', 'Al completar la evaluación la solicitud pasa a finalizada y el informe queda en la carpeta.', 2),
  (8,  'usuario',   'Perfecto, lo cierro hoy.', 3),
  (9,  'usuario',   'Este candidato no tiene CV cargado.', 1),
  (9,  'asistente', 'Puedes subir el CV desde la carpeta de la solicitud; se acepta PDF de hasta 5 MB.', 2),
  (9,  'usuario',   'Lo subo apenas llegue el archivo.', 3),
  (10, 'usuario',   '¿Cuál fue el resultado de la evaluación?', 1),
  (10, 'asistente', 'El resultado está en la sección de evaluación, con las observaciones del evaluador.', 2),
  (10, 'usuario',   'Gracias.', 3),
  (11, 'usuario',   '¿Qué brechas ves frente al cargo?', 1),
  (11, 'asistente', 'Falta experiencia en turnos rotativos y en manejo de indicadores de producción.', 2),
  (11, 'usuario',   'Anótalo para la entrevista final.', 3),
  (12, 'usuario',   'Necesito preguntas técnicas para el cargo.', 1),
  (12, 'asistente', 'Preparé preguntas sobre mantención preventiva, seguridad y trabajo en equipo.', 2),
  (12, 'usuario',   'Súmale una de resolución de problemas.', 3),
  (13, 'usuario',   'Revisa las notas de la entrevista.', 1),
  (13, 'asistente', 'Las notas describen buena comunicación y experiencia previa en planta de proceso.', 2),
  (13, 'usuario',   '¿Algo que objete?', 3),
  (14, 'usuario',   'La carpeta de este postulante está incompleta.', 1),
  (14, 'asistente', 'Faltan las notas de entrevista. El CV y el informe ya están cargados.', 2),
  (14, 'usuario',   'Aviso al evaluador.', 3),
  (15, 'usuario',   '¿Cuáles son las prioridades de la semana?', 1),
  (15, 'asistente', 'Cerrar 20 evaluaciones, asignar responsable a las pendientes y revisar las postulaciones nuevas.', 2),
  (15, 'usuario',   'Bien, con eso partimos.', 3),
  (16, 'usuario',   '¿Cómo viene la carga por evaluador?', 1),
  (16, 'asistente', 'Los cinco evaluadores tienen diez solicitudes asignadas cada uno.', 2),
  (16, 'usuario',   'Entonces está equilibrado.', 3),
  (17, 'usuario',   '¿Cuántas postulaciones son del área técnica?', 1),
  (17, 'asistente', 'La mayor parte corresponde a técnicos de mantención y operadores de planta.', 2),
  (17, 'usuario',   'Filtra esas para revisarlas primero.', 3),
  (18, 'usuario',   '¿Cómo cerramos el mes?', 1),
  (18, 'asistente', 'Se completaron 20 evaluaciones y quedaron 20 solicitudes en proceso.', 2),
  (18, 'usuario',   'Perfecto, prepara el resumen.', 3),
  (19, 'usuario',   '¿Recomiendas contratar a los candidatos finalizados?', 1),
  (19, 'asistente', 'Los informes marcan recomendado y recomendado con observaciones; revisa los no recomendados.', 2),
  (19, 'usuario',   'Revisemos caso a caso.', 3),
  (20, 'usuario',   '¿Cómo van los candidatos en proceso?', 1),
  (20, 'asistente', 'Hay 20 solicitudes en proceso: 10 con entrevista agendada y 10 con entrevista realizada.', 2),
  (20, 'usuario',   'Prioriza las entrevistas agendadas.', 3)
) as m(hilo, rol, texto, orden)
join seed_hilos h on h.n = m.hilo
join public.usuarios u on u.correo = h.usuario
join public.conversaciones c on c.titulo = h.titulo and c.usuario_id = u.id;

commit;
