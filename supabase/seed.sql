-- Datos ficticios para demo y pruebas.
-- Idempotente: funciona sobre una base vacía o poblada y no duplica filas
-- (usa correos propios y claves naturales). Aporta 30 solicitudes: 10 por cada
-- estado del proceso, con sus evaluaciones y documentos, más 30 postulaciones
-- (10 por estado) y 10 conversaciones del asistente.
-- Recargar desde cero: vaciar las tablas de la aplicación y ejecutar este archivo.

begin;

-- 1. Usuarios -------------------------------------------------------------
insert into public.usuarios (id, nombre, correo, rol) values
  ('00000000-0000-4000-8000-000000000001', 'Administrador',     'admin@demo.cl',      'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Ana Analista',      'analista@demo.cl',   'analista'),
  ('00000000-0000-4000-8000-000000000003', 'Elena Evaluadora',  'evaluador@demo.cl',  'evaluador'),
  ('00000000-0000-4000-8000-000000000004', 'Ernesto Evaluador', 'evaluador2@demo.cl', 'evaluador'),
  ('00000000-0000-4000-8000-000000000005', 'Julia Jefatura',    'jefatura@demo.cl',   'jefatura')
on conflict (correo) do nothing;

-- 2. Demo inicial: seis personas con su solicitud --------------------------
insert into public.candidatos (nombre, correo, telefono, cargo, familia) values
  ('Pedro Ficticio',  'pedro.ficticio@correo.test',  '+56 9 1111 1111', 'Operador de planta',       'Operativo'),
  ('María Ejemplo',   'maria.ejemplo@correo.test',   '+56 9 2222 2222', 'Ingeniera de procesos',    'Profesional B C'),
  ('Lucas Prueba',    'lucas.prueba@correo.test',    '+56 9 3333 3333', 'Técnico de mantención',    'Técnico B C'),
  ('Sofía Simulada',  'sofia.simulada@correo.test',  '+56 9 4444 4444', 'Supervisora de turno',     'Supervisor A'),
  ('Diego Inventado', 'diego.inventado@correo.test', '+56 9 5555 5555', 'Asistente administrativo', 'Administrativo'),
  ('Valeria Demo',    'valeria.demo@correo.test',    '+56 9 6666 6666', 'Jefa de producción',       'Jefatura')
on conflict (correo) do nothing;

insert into public.solicitudes
  (candidato_id, cargo, familia, fecha_solicitud, estado, responsable_id, observaciones, etapa_planner, fecha_entrevista)
select c.id, s.cargo, s.familia, s.fecha::date, s.estado, u.id, s.obs, s.etapa, s.entrevista::date
from (values
  ('pedro.ficticio@correo.test',  'Operador de planta',       'Operativo',       '2026-10-01', 'Finalizada', 'evaluador@demo.cl',  'Evaluación completada sin observaciones.', 'Informe enviado',     date '2026-10-05'),
  ('maria.ejemplo@correo.test',   'Ingeniera de procesos',    'Profesional B C', '2026-10-08', 'Finalizada', 'evaluador2@demo.cl', '',                   'Informe enviado',     date '2026-10-12'),
  ('lucas.prueba@correo.test',    'Técnico de mantención',    'Técnico B C',     '2026-10-15', 'En proceso', 'evaluador@demo.cl',  'Entrevista agendada.', 'Entrevista Agendada', date '2026-10-20'),
  ('sofia.simulada@correo.test',  'Supervisora de turno',     'Supervisor A',    '2026-10-20', 'En proceso', 'evaluador2@demo.cl', '',                   'Entrevista Realizada', date '2026-10-24'),
  ('diego.inventado@correo.test', 'Asistente administrativo', 'Administrativo',  '2026-10-24', 'Pendiente',  null,                'Falta asignar responsable.', 'Evaluación Recibida', null),
  ('valeria.demo@correo.test',    'Jefa de producción',       'Jefatura',        '2026-10-27', 'Pendiente',  'evaluador@demo.cl',  '',                   'Evaluación Recibida', null)
) s(correo, cargo, familia, fecha, estado, resp, obs, etapa, entrevista)
join public.candidatos c on c.correo = s.correo
left join public.usuarios u on u.correo = s.resp
where not exists (select 1 from public.solicitudes x where x.candidato_id = c.id);

insert into public.evaluaciones (solicitud_id, fecha_evaluacion, resultado, observaciones, estado)
select s.id, e.fecha::date, e.resultado, e.obs, e.estado
from (values
  ('pedro.ficticio@correo.test', '2026-10-05', 'Recomendado',                'Cumple con el perfil del cargo.',                    'Completada'),
  ('maria.ejemplo@correo.test',  '2026-10-12', 'Recomendado con observaciones', 'Se sugiere reforzar inducción en seguridad.', 'Completada')
) e(correo, fecha, resultado, obs, estado)
join public.candidatos c on c.correo = e.correo
join public.solicitudes s on s.candidato_id = c.id
on conflict (solicitud_id) do nothing;

insert into public.postulaciones (nombre, correo, telefono, cargo, familia, mensaje, estado)
select p.nombre, p.correo, p.tel, p.cargo, p.familia, p.msg, p.estado
from (values
  ('Camila Rojas', 'camila.rojas@correo.test', '+56 9 7777 1111', 'Operador/a de planta',   'Operativo',     'Me interesa trabajar en la planta de Puerto Montt.', 'Pendiente'),
  ('Matías Silva', 'matias.silva@correo.test', '+56 9 8888 2222', 'Técnico/a de mantención', 'Técnico B C',  'Tengo experiencia en mantención industrial.',        'Pendiente')
) p(nombre, correo, tel, cargo, familia, msg, estado)
where not exists (select 1 from public.postulaciones x where x.correo = p.correo);

-- 3. Volumen: 30 personas, 10 solicitudes por estado ----------------------
create temp table seed_personas (
  n          int primary key,
  nombre     text not null,
  correo     text not null unique,
  telefono   text not null,
  cargo      text not null,
  familia    text not null,
  estado     text not null,
  fecha      date not null,
  etapa      text not null,
  resp       text,
  entrevista date,
  obs        text not null
) on commit drop;

insert into seed_personas (n, nombre, correo, telefono, cargo, familia, estado, fecha, etapa, resp, entrevista, obs)
select
  i,
  nom || ' ' || ape,
  'demo' || lpad(i::text, 2, '0') || '@correo.test',
  '+56 9 ' || lpad((3000 + i)::text, 4, '0') || ' ' || lpad((1000 + i)::text, 4, '0'),
  (array['Operador de planta', 'Técnico de mantención', 'Asistente administrativo', 'Ingeniero de procesos',
          'Supervisor de turno', 'Analista de calidad', 'Jefa de producción', 'Prevención de riesgos',
          'Maestro electricista', 'Contador general'])[((i - 1) % 10) + 1],
  (array['Operativo', 'Técnico B C', 'Administrativo', 'Profesional B C', 'Supervisor A',
          'Profesional A', 'Jefatura', 'Profesional B', 'Técnico A', 'Profesional A'])[((i - 1) % 10) + 1],
  case when i <= 10 then 'Pendiente' when i <= 20 then 'En proceso' else 'Finalizada' end,
  date '2026-08-03' + (i * 3),
  case when i <= 10 then 'Evaluación Recibida'
       when i <= 15 then 'Entrevista Agendada'
       when i <= 20 then 'Entrevista Realizada'
       else 'Informe enviado' end,
  case when i <= 10 then null when i % 2 = 0 then 'evaluador@demo.cl' else 'evaluador2@demo.cl' end,
  case when i <= 10 then null else date '2026-08-03' + (i * 3) + 5 end,
  case when i <= 10 then 'Postulación recibida desde el portal. Falta asignar responsable.'
       when i <= 20 then 'Entrevista agendada con el candidato.'
       else 'Evaluación completada. Se envió el informe a la jefatura.' end
from generate_series(1, 30) as s(i)
cross join lateral (
  select (array['Camila', 'Matías', 'Valentina', 'Joaquín', 'Fernanda', 'Ignacio', 'Constanza', 'Rodrigo', 'Antonella', 'Sebastián',
                'Daniela', 'Felipe', 'Paula', 'Andrés', 'Camilo', 'Macarena', 'Nicolás', 'Javiera', 'Tomás', 'Bárbara',
                'Diego', 'Josefa', 'Martín', 'Emilia', 'Renzo', 'Antonia', 'Gaspar', 'Maite', 'Benjamín', 'Florencia'])[((i - 1) % 30) + 1] as nom,
         (array['Rojas', 'Silva', 'Contreras', 'Morales', 'Vargas', 'Herrera', 'Guzmán', 'Paredes', 'Navarro', 'Figueroa',
                'Álvarez', 'Cáceres', 'Espinoza', 'Reyes', 'Salinas', 'Torres', 'Vergara', 'Zúñiga', 'Molina', 'Sepúlveda',
                'Castillo', 'Bravo', 'Quintana', 'Riquelme', 'Olivares', 'Peña', 'Araya', 'Soto', 'Leal', 'Cárdenas'])[((i - 1) % 30) + 1] as ape
) a;

insert into public.candidatos (nombre, correo, telefono, cargo, familia)
select nombre, correo, telefono, cargo, familia from seed_personas
on conflict (correo) do nothing;

insert into public.solicitudes
  (candidato_id, cargo, familia, fecha_solicitud, estado, responsable_id, observaciones, etapa_planner, fecha_entrevista)
select c.id, p.cargo, p.familia, p.fecha, p.estado, u.id, p.obs, p.etapa, p.entrevista
from seed_personas p
join public.candidatos c on c.correo = p.correo
left join public.usuarios u on u.correo = p.resp
where not exists (select 1 from public.solicitudes x where x.candidato_id = c.id);

-- Borrador para las que siguen en curso y completadas para las finalizadas.
insert into public.evaluaciones (solicitud_id, fecha_evaluacion, resultado, observaciones, estado)
select s.id,
       p.fecha + 7,
       case (p.n % 3)
         when 0 then 'Recomendado'
         when 1 then 'Recomendado con observaciones'
         else 'No recomendado'
       end,
       case when p.estado = 'Finalizada' then 'Evaluación cerrada y enviada a la jefatura.' else 'Borrador en preparación.' end,
       case when p.estado = 'Finalizada' then 'Completada' else 'Borrador' end
from seed_personas p
join public.candidatos c on c.correo = p.correo
join public.solicitudes s on s.candidato_id = c.id
where p.estado <> 'Pendiente'
on conflict (solicitud_id) do nothing;

-- Tres documentos por solicitud: CV, entrevista e informe.
insert into public.documentos
  (solicitud_id, tipo, nombre_original, mime, bytes, contenido, texto_extraido, creado_por)
select s.id, t.tipo, t.nombre, t.mime, octet_length(t.contenido), t.contenido, t.texto, u.id
from seed_personas p
join public.candidatos c on c.correo = p.correo
join public.solicitudes s on s.candidato_id = c.id
cross join (values
  ('cv',         'CV del postulante.pdf',      'application/pdf',
                   decode('255044462d312e34', 'hex') || decode(repeat('41', 1024), 'hex'),
                   'Currículum del postulante: experiencia, formación y datos de contacto declarados.'),
  ('entrevista', 'Notas de entrevista.docx',   'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                   decode('504b0304', 'hex') || decode(repeat('42', 1024), 'hex'),
                   'Notas de la entrevista: respuestas técnicas, conductuales y observaciones del evaluador.'),
  ('informe',    'Informe de selección.xlsx',  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                   decode('504b0304', 'hex') || decode(repeat('43', 1024), 'hex'),
                   'Informe de selección con escalas por cargo, resultados y recomendación final.')
) as t(tipo, nombre, mime, contenido, texto)
left join public.usuarios u on u.correo = 'admin@demo.cl'
on conflict (solicitud_id, tipo) do nothing;

-- 4. Postulaciones: 10 por estado del triaje -------------------------------
insert into public.postulaciones (nombre, correo, telefono, cargo, familia, mensaje, estado)
select
  nom || ' ' || ape,
  'portal' || lpad(i::text, 2, '0') || '@correo.test',
  '+56 9 ' || lpad((7000 + i)::text, 4, '0') || ' ' || lpad((2000 + i)::text, 4, '0'),
  (array['Operador de planta', 'Técnico de mantención', 'Asistente administrativo', 'Ingeniero de procesos',
          'Supervisor de turno', 'Analista de calidad', 'Jefa de producción', 'Prevención de riesgos',
          'Maestro electricista', 'Contador general'])[((i - 1) % 10) + 1],
  (array['Operativo', 'Técnico B C', 'Administrativo', 'Profesional B C', 'Supervisor A',
          'Profesional A', 'Jefatura', 'Profesional B', 'Técnico A', 'Profesional A'])[((i - 1) % 10) + 1],
  case (i % 3)
    when 0 then 'Me interesa el cargo, tengo experiencia en el área.'
    when 1 then 'Adjunto mi CV. Quedo atento a la conversación.'
    else 'Busco oportunidades de crecimiento en la empresa.'
  end,
  case when i <= 10 then 'Pendiente' when i <= 20 then 'Aceptada' else 'Rechazada' end
from generate_series(1, 30) as s(i)
cross join lateral (
  select (array['Camila', 'Matías', 'Valentina', 'Joaquín', 'Fernanda', 'Ignacio', 'Constanza', 'Rodrigo', 'Antonella', 'Sebastián',
                'Daniela', 'Felipe', 'Paula', 'Andrés', 'Camilo', 'Macarena', 'Nicolás', 'Javiera', 'Tomás', 'Bárbara',
                'Diego', 'Josefa', 'Martín', 'Emilia', 'Renzo', 'Antonia', 'Gaspar', 'Maite', 'Benjamín', 'Florencia'])[((i + 14) % 30) + 1] as nom,
         (array['Rojas', 'Silva', 'Contreras', 'Morales', 'Vargas', 'Herrera', 'Guzmán', 'Paredes', 'Navarro', 'Figueroa',
                'Álvarez', 'Cáceres', 'Espinoza', 'Reyes', 'Salinas', 'Torres', 'Vergara', 'Zúñiga', 'Molina', 'Sepúlveda',
                'Castillo', 'Bravo', 'Quintana', 'Riquelme', 'Olivares', 'Peña', 'Araya', 'Soto', 'Leal', 'Cárdenas'])[((i + 14) % 30) + 1] as ape
) a
where not exists (select 1 from public.postulaciones x where x.correo = 'portal' || lpad(i::text, 2, '0') || '@correo.test');

-- 5. Conversaciones del asistente -----------------------------------------
insert into public.conversaciones (usuario_id, titulo, contexto_tipo, contexto_id)
select u.id, h.titulo, 'general', null
from (values
  ('Revisión de postulaciones del portal', 'analista@demo.cl'),
  ('Resumen semanal de solicitudes',       'jefatura@demo.cl'),
  ('Solicitudes sin responsable',          'analista@demo.cl'),
  ('Preparación de entrevistas',           'evaluador@demo.cl'),
  ('Candidatos recomendados del mes',      'evaluador2@demo.cl'),
  ('Indicadores del panel',                'admin@demo.cl')
) h(titulo, usuario)
join public.usuarios u on u.correo = h.usuario
where not exists (select 1 from public.conversaciones c where c.titulo = h.titulo and c.usuario_id = u.id);

insert into public.conversaciones (usuario_id, titulo, contexto_tipo, contexto_id)
select u.id, h.titulo, 'solicitud', s.id
from (values
  (1, 'Documentos pendientes de la carpeta', 'analista@demo.cl'),
  (2, 'Informe de selección listo',          'evaluador@demo.cl'),
  (3, 'Candidato sin CV cargado',            'analista@demo.cl'),
  (4, 'Resultado de la evaluación',          'evaluador2@demo.cl')
) h(n, titulo, usuario)
join public.usuarios u on u.correo = h.usuario
join (
  select id, row_number() over (order by fecha_solicitud, id) as rn
  from public.solicitudes
  where estado = 'En proceso'
) s on s.rn = h.n
where not exists (select 1 from public.conversaciones c where c.titulo = h.titulo and c.usuario_id = u.id);

insert into public.conversacion_mensajes (conversacion_id, rol, texto)
select c.id, m.rol, m.texto
from (values
  ('Revisión de postulaciones del portal', 'analista@demo.cl', 'usuario',   '¿Cuántas postulaciones pendientes hay hoy?'),
  ('Revisión de postulaciones del portal', 'analista@demo.cl', 'asistente', 'Hay doce postulaciones pendientes en la bandeja. Puedo resumirte las más recientes.'),
  ('Resumen semanal de solicitudes',       'jefatura@demo.cl', 'usuario',   '¿Cómo cerró la semana en solicitudes?'),
  ('Resumen semanal de solicitudes',       'jefatura@demo.cl', 'asistente', 'Cerraron diez solicitudes y quedaron diez pendientes de asignar responsable.'),
  ('Solicitudes sin responsable',          'analista@demo.cl', 'usuario',   '¿Qué solicitudes están sin responsable?'),
  ('Solicitudes sin responsable',          'analista@demo.cl', 'asistente', 'Las solicitudes en estado pendiente no tienen responsable asignado todavía.'),
  ('Preparación de entrevistas',           'evaluador@demo.cl', 'usuario',  'Prepara las preguntas para la entrevista de esta semana.'),
  ('Preparación de entrevistas',           'evaluador@demo.cl', 'asistente', 'Preparé ocho preguntas técnicas y cuatro conductuales para las entrevistas agendadas.'),
  ('Candidatos recomendados del mes',      'evaluador2@demo.cl', 'usuario', '¿Cuántos candidatos quedaron recomendados?'),
  ('Candidatos recomendados del mes',      'evaluador2@demo.cl', 'asistente', 'La mayoría quedó recomendado o recomendado con observaciones; revisa el informe de selección.'),
  ('Indicadores del panel',                'admin@demo.cl', 'usuario',   '¿Qué indicadores muestra el panel hoy?'),
  ('Indicadores del panel',                'admin@demo.cl', 'asistente', 'Muestra candidatos registrados, solicitudes pendientes, en proceso y evaluaciones completadas.'),
  ('Documentos pendientes de la carpeta',  'analista@demo.cl', 'usuario',   '¿Qué documentos faltan en esta carpeta?'),
  ('Documentos pendientes de la carpeta',  'analista@demo.cl', 'asistente', 'Revisa el CV, las notas de entrevista y el informe de selección de esta carpeta.'),
  ('Informe de selección listo',           'evaluador@demo.cl', 'usuario',  'El informe de selección ya está listo para enviar.'),
  ('Informe de selección listo',           'evaluador@demo.cl', 'asistente', 'Al marcar la evaluación como completada la solicitud pasa a finalizada y el informe queda en la carpeta.'),
  ('Candidato sin CV cargado',             'analista@demo.cl', 'usuario',   'Este candidato no tiene CV cargado.'),
  ('Candidato sin CV cargado',             'analista@demo.cl', 'asistente', 'Puedes subir el CV en la carpeta de la solicitud; se acepta PDF de hasta 5 MB.'),
  ('Resultado de la evaluación',           'evaluador2@demo.cl', 'usuario', '¿Cuál fue el resultado de la evaluación?'),
  ('Resultado de la evaluación',           'evaluador2@demo.cl', 'asistente', 'El resultado queda en la sección de evaluación de la solicitud, con sus observaciones.')
) m(titulo, usuario, rol, texto)
join public.conversaciones c on c.titulo = m.titulo
join public.usuarios u on u.id = c.usuario_id and u.correo = m.usuario
where not exists (
  select 1 from public.conversacion_mensajes x
  where x.conversacion_id = c.id and x.texto = m.texto
);

commit;
