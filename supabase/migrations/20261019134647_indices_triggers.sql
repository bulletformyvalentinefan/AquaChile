-- 0004 · Índices y triggers de updated_at
-- ============================================================================

create index if not exists postulaciones_estado_idx on public.postulaciones_publicas (estado);
create index if not exists postulaciones_expires_idx on public.postulaciones_publicas (expires_at);

create index if not exists solicitudes_estado_idx on public.solicitudes_evaluacion (estado) where deleted_at is null;
create index if not exists solicitudes_familia_idx on public.solicitudes_evaluacion (familia_cargo);
create index if not exists solicitudes_fecha_idx on public.solicitudes_evaluacion (fecha_solicitud desc);
create index if not exists solicitudes_analista_idx on public.solicitudes_evaluacion (analista_id);
create index if not exists solicitudes_evaluador_idx on public.solicitudes_evaluacion (evaluador_id);

create index if not exists asignaciones_evaluador_idx on public.asignaciones (evaluador_id);

create index if not exists documentos_solicitud_idx on public.documentos (solicitud_id);
create index if not exists documentos_postulacion_idx on public.documentos (postulacion_id);

create index if not exists eventos_entidad_idx on public.eventos (entidad, entidad_id);
create index if not exists eventos_created_idx on public.eventos (created_at desc);

create index if not exists notificaciones_usuario_idx on public.notificaciones (usuario_id, leida_at);

drop trigger if exists candidatos_updated on public.candidatos;
create trigger candidatos_updated
before update on public.candidatos
for each row execute function public.set_updated_at();

drop trigger if exists solicitudes_updated on public.solicitudes_evaluacion;
create trigger solicitudes_updated
before update on public.solicitudes_evaluacion
for each row execute function public.set_updated_at();

drop trigger if exists evaluaciones_updated on public.evaluaciones;
create trigger evaluaciones_updated
before update on public.evaluaciones
for each row execute function public.set_updated_at();
