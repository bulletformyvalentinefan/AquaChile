-- Endurecimiento de RLS e índices para las consultas reales del backend.
-- No cambia datos ni el contrato de la API. Aplicar después de las migraciones
-- 20261120140000 (S1) y 20261104150000 (trigger de evaluación).

-- Las tablas de S1 quedaron sin RLS, a diferencia del resto del esquema.
-- La Data API de Supabase queda denegada por defecto y el backend sigue
-- entrando con la conexión Postgres (dueño de las tablas).
alter table public.plantas enable row level security;
alter table public.familias_cargo enable row level security;
alter table public.cargos enable row level security;
alter table public.perfiles_cargo enable row level security;
alter table public.requisiciones enable row level security;
alter table public.requisicion_aprobaciones enable row level security;

-- 20261104150000 volvió a crear la función sin el search_path fijado que
-- agregaba 20261031151010. Sin esto, un objeto temporal puede sombrear
-- public.solicitudes dentro del trigger.
alter function public.finalizar_solicitud_por_evaluacion()
  set search_path = public, pg_temp;

-- Detección de postulaciones duplicadas: lower(correo) y, si existe, la vacante.
create index if not exists postulaciones_correo_lower_idx
  on public.postulaciones (lower(correo), requisicion_id);

-- Dashboard de jefatura: requisiciones propias ordenadas por fecha.
create index if not exists requisiciones_solicitante_idx
  on public.requisiciones (solicitante_id, creado_en desc);

-- Cuota diaria de correo y recordatorios pendientes.
create index if not exists mensajes_enviado_idx
  on public.mensajes (enviado_en)
  where enviado_en is not null;

create index if not exists solicitudes_recordatorio_idx
  on public.solicitudes (fecha_entrevista)
  where recordatorio_enviado = false;

-- Portal del candidato: derechos listados por postulación.
create index if not exists solicitudes_derecho_postulacion_idx
  on public.solicitudes_derecho (postulacion_id, creado_en desc);
