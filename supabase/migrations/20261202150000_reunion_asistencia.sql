-- Inicio y fin reales de la reunión de Teams, según el reporte de asistencia.
alter table public.solicitudes
  add column if not exists reunion_inicio_en timestamptz,
  add column if not exists reunion_fin_en timestamptz;
