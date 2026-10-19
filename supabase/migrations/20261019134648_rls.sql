-- 0005 · Row Level Security por rol y pertenencia
-- Defensa en profundidad: la API Go usa service_role (bypassa RLS) y además
-- valida el rol. Estas políticas protegen el Data API directo.
-- ============================================================================

-- Helpers de acceso ----------------------------------------------------------
create or replace function public.puede_ver_solicitud(p_solicitud uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.solicitudes_evaluacion s
    where s.id = p_solicitud
      and (
        public.tiene_rol('jefatura', 'admin')
        or s.analista_id = auth.uid()
        or s.evaluador_id = auth.uid()
        or exists (
          select 1 from public.asignaciones a
          where a.solicitud_id = s.id and a.evaluador_id = auth.uid()
        )
      )
  )
$$;

create or replace function public.puede_editar_solicitud(p_solicitud uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.solicitudes_evaluacion s
    where s.id = p_solicitud
      and (
        public.tiene_rol('admin')
        or (public.tiene_rol('analista') and s.analista_id = auth.uid())
        or exists (
          select 1 from public.asignaciones a
          where a.solicitud_id = s.id and a.evaluador_id = auth.uid()
        )
      )
  )
$$;

-- Habilitar RLS --------------------------------------------------------------
alter table public.usuarios enable row level security;
alter table public.familias_cargo_plantillas enable row level security;
alter table public.estados_flujo enable row level security;
alter table public.candidatos enable row level security;
alter table public.postulaciones_publicas enable row level security;
alter table public.solicitudes_evaluacion enable row level security;
alter table public.asignaciones enable row level security;
alter table public.evaluaciones enable row level security;
alter table public.documentos enable row level security;
alter table public.eventos enable row level security;
alter table public.notificaciones enable row level security;

-- usuarios -------------------------------------------------------------------
drop policy if exists usuarios_self_select on public.usuarios;
create policy usuarios_self_select on public.usuarios
  for select to authenticated
  using (id = auth.uid() or public.tiene_rol('admin'));

drop policy if exists usuarios_admin_write on public.usuarios;
create policy usuarios_admin_write on public.usuarios
  for all to authenticated
  using (public.tiene_rol('admin'))
  with check (public.tiene_rol('admin'));

-- catálogos ------------------------------------------------------------------
drop policy if exists familias_read on public.familias_cargo_plantillas;
create policy familias_read on public.familias_cargo_plantillas
  for select to authenticated using (true);

drop policy if exists familias_admin_write on public.familias_cargo_plantillas;
create policy familias_admin_write on public.familias_cargo_plantillas
  for all to authenticated
  using (public.tiene_rol('admin'))
  with check (public.tiene_rol('admin'));

drop policy if exists estados_read on public.estados_flujo;
create policy estados_read on public.estados_flujo
  for select to authenticated using (true);

drop policy if exists estados_admin_write on public.estados_flujo;
create policy estados_admin_write on public.estados_flujo
  for all to authenticated
  using (public.tiene_rol('admin'))
  with check (public.tiene_rol('admin'));

-- candidatos -----------------------------------------------------------------
drop policy if exists candidatos_read on public.candidatos;
create policy candidatos_read on public.candidatos
  for select to authenticated
  using (public.tiene_rol('analista', 'evaluador', 'jefatura', 'admin'));

drop policy if exists candidatos_write on public.candidatos;
create policy candidatos_write on public.candidatos
  for all to authenticated
  using (public.tiene_rol('analista', 'admin'))
  with check (public.tiene_rol('analista', 'admin'));

-- postulaciones públicas (el portal público entra por la API Go) -------------
drop policy if exists postulaciones_read on public.postulaciones_publicas;
create policy postulaciones_read on public.postulaciones_publicas
  for select to authenticated
  using (public.tiene_rol('analista', 'admin'));

drop policy if exists postulaciones_write on public.postulaciones_publicas;
create policy postulaciones_write on public.postulaciones_publicas
  for all to authenticated
  using (public.tiene_rol('analista', 'admin'))
  with check (public.tiene_rol('analista', 'admin'));

-- solicitudes ----------------------------------------------------------------
drop policy if exists solicitudes_read on public.solicitudes_evaluacion;
create policy solicitudes_read on public.solicitudes_evaluacion
  for select to authenticated
  using (public.puede_ver_solicitud(id));

drop policy if exists solicitudes_edit on public.solicitudes_evaluacion;
create policy solicitudes_edit on public.solicitudes_evaluacion
  for all to authenticated
  using (public.puede_editar_solicitud(id))
  with check (public.puede_editar_solicitud(id));

-- asignaciones ---------------------------------------------------------------
drop policy if exists asignaciones_read on public.asignaciones;
create policy asignaciones_read on public.asignaciones
  for select to authenticated
  using (public.puede_ver_solicitud(solicitud_id) or evaluador_id = auth.uid());

drop policy if exists asignaciones_write on public.asignaciones;
create policy asignaciones_write on public.asignaciones
  for all to authenticated
  using (public.tiene_rol('analista', 'admin'))
  with check (public.tiene_rol('analista', 'admin'));

-- evaluaciones ---------------------------------------------------------------
drop policy if exists evaluaciones_read on public.evaluaciones;
create policy evaluaciones_read on public.evaluaciones
  for select to authenticated
  using (public.puede_ver_solicitud(solicitud_id));

drop policy if exists evaluaciones_write on public.evaluaciones;
create policy evaluaciones_write on public.evaluaciones
  for all to authenticated
  using (public.puede_editar_solicitud(solicitud_id))
  with check (public.puede_editar_solicitud(solicitud_id));

-- documentos -----------------------------------------------------------------
drop policy if exists documentos_read on public.documentos;
create policy documentos_read on public.documentos
  for select to authenticated
  using (
    (solicitud_id is not null and public.puede_ver_solicitud(solicitud_id))
    or (postulacion_id is not null and public.tiene_rol('analista', 'admin'))
  );

drop policy if exists documentos_write on public.documentos;
create policy documentos_write on public.documentos
  for all to authenticated
  using (
    (solicitud_id is not null and public.puede_editar_solicitud(solicitud_id))
    or (postulacion_id is not null and public.tiene_rol('analista', 'admin'))
  )
  with check (
    (solicitud_id is not null and public.puede_editar_solicitud(solicitud_id))
    or (postulacion_id is not null and public.tiene_rol('analista', 'admin'))
  );

-- auditoría: lectura para jefatura/admin; sin políticas de escritura ----------
drop policy if exists eventos_read on public.eventos;
create policy eventos_read on public.eventos
  for select to authenticated
  using (public.tiene_rol('jefatura', 'admin'));

-- notificaciones: solo el destinatario ---------------------------------------
drop policy if exists notificaciones_own_read on public.notificaciones;
create policy notificaciones_own_read on public.notificaciones
  for select to authenticated
  using (usuario_id = auth.uid());

drop policy if exists notificaciones_own_update on public.notificaciones;
create policy notificaciones_own_update on public.notificaciones
  for update to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());
