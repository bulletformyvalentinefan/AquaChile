-- 0006 · Funciones transaccionales y máquina de estados
-- Estas funciones son la única vía de escritura crítica desde la API Go:
-- aceptar, rechazar, transicionar, guardar/aprobar evaluación y purgar TTL.
-- ============================================================================

-- Aceptar postulación → crea solicitud + candidato + evento (idempotente) -----
create or replace function public.aceptar_postulacion(
  p_postulacion_id uuid,
  p_actor uuid default null
) returns public.solicitudes_evaluacion
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_post public.postulaciones_publicas;
  v_solicitud public.solicitudes_evaluacion;
  v_candidato uuid;
begin
  if v_actor is null then
    raise exception 'Actor requerido' using errcode = 'P0001';
  end if;
  if v_rol is not null and v_rol not in ('analista', 'admin') then
    raise exception 'No autorizado' using errcode = 'P0001';
  end if;

  select * into v_post from public.postulaciones_publicas
   where id = p_postulacion_id for update;
  if v_post.id is null then
    raise exception 'Postulación no encontrada' using errcode = 'P0002';
  end if;

  select * into v_solicitud from public.solicitudes_evaluacion
   where postulacion_id = p_postulacion_id;
  if v_solicitud.id is not null then
    return v_solicitud; -- idempotente: doble aceptación = una solicitud
  end if;

  if v_post.estado <> 'PENDIENTE' then
    raise exception 'La postulación no está pendiente' using errcode = 'P0001';
  end if;

  select id into v_candidato from public.candidatos
   where nombre_normalizado = lower(btrim(v_post.nombre_completo));
  if v_candidato is null then
    insert into public.candidatos (nombre_completo, origen)
    values (v_post.nombre_completo, 'EXTERNO')
    returning id into v_candidato;
  end if;

  insert into public.solicitudes_evaluacion (
    candidato_id, postulacion_id, analista_id,
    reclutador_asignado, familia_cargo, nombre_cargo, ubicacion, ceco, origen, estado
  ) values (
    v_candidato, v_post.id, v_actor,
    'Por asignar', v_post.familia_cargo, v_post.cargo_interes, 'Por definir', '00000', 'EXTERNO',
    'Evaluacion_Recibida'
  ) returning * into v_solicitud;

  update public.postulaciones_publicas
     set estado = 'ACEPTADA', decided_by = v_actor, decided_at = now()
   where id = v_post.id;

  insert into public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id, postulacion_id, from_estado, to_estado)
  values (v_actor, 'postulacion', v_post.id, 'aceptar', v_solicitud.id, v_post.id, 'PENDIENTE', 'ACEPTADA');

  return v_solicitud;
end;
$$;

-- Rechazar postulación con motivo -------------------------------------------
create or replace function public.rechazar_postulacion(
  p_postulacion_id uuid,
  p_motivo text,
  p_actor uuid default null
) returns public.postulaciones_publicas
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_post public.postulaciones_publicas;
begin
  if v_actor is null then
    raise exception 'Actor requerido' using errcode = 'P0001';
  end if;
  if v_rol is not null and v_rol not in ('analista', 'admin') then
    raise exception 'No autorizado' using errcode = 'P0001';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Motivo requerido' using errcode = 'P0001';
  end if;

  select * into v_post from public.postulaciones_publicas
   where id = p_postulacion_id for update;
  if v_post.id is null then
    raise exception 'Postulación no encontrada' using errcode = 'P0002';
  end if;

  update public.postulaciones_publicas
     set estado = 'RECHAZADA', motivo_rechazo = p_motivo, decided_by = v_actor, decided_at = now()
   where id = p_postulacion_id
   returning * into v_post;

  insert into public.eventos (actor_id, entidad, entidad_id, accion, postulacion_id, from_estado, to_estado, payload)
  values (v_actor, 'postulacion', p_postulacion_id, 'rechazar', p_postulacion_id, 'PENDIENTE', 'RECHAZADA',
          jsonb_build_object('motivo', p_motivo));

  return v_post;
end;
$$;

-- Máquina de estados del Planner --------------------------------------------
create or replace function public.transicionar_solicitud(
  p_solicitud_id uuid,
  p_destino estado_flujo_tipo,
  p_motivo text default null,
  p_actor uuid default null
) returns public.solicitudes_evaluacion
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_actual estado_flujo_tipo;
  v_permitido boolean;
  v_row public.solicitudes_evaluacion;
begin
  if v_actor is null then
    raise exception 'Actor requerido' using errcode = 'P0001';
  end if;

  select estado into v_actual from public.solicitudes_evaluacion
   where id = p_solicitud_id and deleted_at is null for update;
  if v_actual is null then
    raise exception 'Solicitud no encontrada' using errcode = 'P0002';
  end if;

  if p_destino = v_actual then
    select * into v_row from public.solicitudes_evaluacion where id = p_solicitud_id;
    return v_row;
  end if;

  v_permitido := case
    when v_actual = 'Evaluacion_Recibida' and p_destino = 'Entrevista_Agendada'
      then v_rol is null or v_rol in ('analista', 'evaluador', 'admin')
    when v_actual = 'Entrevista_Agendada' and p_destino = 'Entrevista_Realizada'
      then v_rol is null or v_rol in ('evaluador', 'admin')
    when v_actual = 'Entrevista_Realizada' and p_destino = 'Informe_Enviado'
      then v_rol is null or v_rol in ('evaluador', 'admin')
    else false
  end;

  if not v_permitido then
    raise exception 'Transición no permitida de % a %', v_actual, p_destino using errcode = 'P0001';
  end if;

  update public.solicitudes_evaluacion
     set estado = p_destino,
         fecha_envio = case when p_destino = 'Informe_Enviado' and fecha_envio is null then current_date else fecha_envio end,
         version = version + 1
   where id = p_solicitud_id
   returning * into v_row;

  insert into public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id, from_estado, to_estado, payload)
  values (v_actor, 'solicitud', p_solicitud_id, 'transicion', p_solicitud_id, v_actual::text, p_destino::text,
          jsonb_build_object('motivo', p_motivo));

  return v_row;
end;
$$;

-- Guardar borrador de evaluación (upsert) -----------------------------------
create or replace function public.guardar_evaluacion(
  p_solicitud_id uuid,
  p_notas text,
  p_competencias jsonb,
  p_evidencia text,
  p_sintesis text,
  p_fortalezas text,
  p_brechas text,
  p_ajuste ajuste_tipo default null,
  p_actor uuid default null
) returns public.evaluaciones
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_row public.evaluaciones;
begin
  if v_actor is null then
    raise exception 'Actor requerido' using errcode = 'P0001';
  end if;
  if v_rol is not null and v_rol not in ('evaluador', 'admin') then
    raise exception 'No autorizado' using errcode = 'P0001';
  end if;

  insert into public.evaluaciones (
    solicitud_id, evaluador_id, notas, competencias, evidencia, sintesis, fortalezas, brechas, ajuste, estado
  ) values (
    p_solicitud_id, v_actor, coalesce(p_notas, ''), coalesce(p_competencias, '[]'::jsonb),
    coalesce(p_evidencia, ''), coalesce(p_sintesis, ''), coalesce(p_fortalezas, ''), coalesce(p_brechas, ''),
    p_ajuste, 'borrador'
  )
  on conflict (solicitud_id) do update
    set notas = excluded.notas,
        competencias = excluded.competencias,
        evidencia = excluded.evidencia,
        sintesis = excluded.sintesis,
        fortalezas = excluded.fortalezas,
        brechas = excluded.brechas,
        ajuste = excluded.ajuste,
        estado = 'borrador',
        evaluador_id = v_actor
  returning * into v_row;

  update public.solicitudes_evaluacion
     set evaluador_id = v_actor, ajuste = p_ajuste, version = version + 1
   where id = p_solicitud_id;

  insert into public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id)
  values (v_actor, 'evaluacion', v_row.id, 'guardar_borrador', p_solicitud_id);

  return v_row;
end;
$$;

-- Aprobar y enviar informe ---------------------------------------------------
create or replace function public.aprobar_evaluacion(
  p_solicitud_id uuid,
  p_categoria categoria_tipo,
  p_ajuste ajuste_tipo default null,
  p_actor uuid default null
) returns public.solicitudes_evaluacion
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_row public.solicitudes_evaluacion;
  v_eval public.evaluaciones;
begin
  if v_actor is null then
    raise exception 'Actor requerido' using errcode = 'P0001';
  end if;
  if v_rol is not null and v_rol not in ('evaluador', 'admin') then
    raise exception 'No autorizado' using errcode = 'P0001';
  end if;

  select * into v_eval from public.evaluaciones where solicitud_id = p_solicitud_id;
  if v_eval.id is null then
    raise exception 'La evaluación no existe' using errcode = 'P0002';
  end if;

  update public.evaluaciones
     set estado = 'aprobada',
         categoria = p_categoria,
         ajuste = coalesce(p_ajuste, ajuste),
         aprobada_por = v_actor,
         aprobada_at = now()
   where solicitud_id = p_solicitud_id
   returning * into v_eval;

  update public.solicitudes_evaluacion
     set estado = 'Informe_Enviado',
         categoria = p_categoria,
         ajuste = coalesce(p_ajuste, ajuste),
         fecha_envio = coalesce(fecha_envio, current_date),
         version = version + 1
   where id = p_solicitud_id
   returning * into v_row;

  insert into public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id, from_estado, to_estado, payload)
  values (v_actor, 'solicitud', p_solicitud_id, 'aprobar', p_solicitud_id, 'Entrevista_Realizada', 'Informe_Enviado',
          jsonb_build_object('categoria', p_categoria, 'ajuste', p_ajuste));

  return v_row;
end;
$$;

-- Purga TTL / anonimización (idempotente) ------------------------------------
create or replace function public.purgar_postulaciones(
  p_ahora timestamptz default now()
) returns table (expiradas bigint, anonimizadas bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_expiradas bigint;
  v_anonimizadas bigint;
begin
  with cte_expiradas as (
    update public.postulaciones_publicas
       set estado = 'EXPIRADA',
           anonimizada_at = p_ahora,
           nombre_completo = left(nombre_completo, 2) || '***',
           correo_hash = 'anonimizado',
           ip_hash = 'anonimizado',
           cv_ref = null
     where estado = 'PENDIENTE'
       and expires_at < p_ahora
       and anonimizada_at is null
     returning 1
  )
  select count(*) into v_expiradas from cte_expiradas;

  with cte_anonimizadas as (
    update public.postulaciones_publicas
       set anonimizada_at = p_ahora,
           nombre_completo = left(nombre_completo, 2) || '***',
           correo_hash = 'anonimizado',
           ip_hash = 'anonimizado',
           cv_ref = null
     where estado = 'RECHAZADA'
       and decided_at < p_ahora - interval '30 days'
       and anonimizada_at is null
     returning 1
  )
  select count(*) into v_anonimizadas from cte_anonimizadas;

  return query select v_expiradas, v_anonimizadas;
end;
$$;
