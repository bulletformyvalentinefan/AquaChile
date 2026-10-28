-- 0006 · Funciones transaccionales y máquina de estados
-- Estas funciones son la única vía de escritura crítica desde la API Go:
-- aceptar, rechazar, transicionar, guardar/aprobar evaluación y purgar TTL.
-- ============================================================================

-- Aceptar postulación → crea solicitud + candidato + evento (idempotente) -----
-- 1. Corrección en aceptar_postulacion (Validación estricta y ON CONFLICT)
CREATE OR REPLACE FUNCTION public.aceptar_postulacion(
  p_postulacion_id UUID,
  p_actor UUID DEFAULT NULL
) RETURNS public.solicitudes_evaluacion
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor UUID := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_post public.postulaciones_publicas;
  v_solicitud public.solicitudes_evaluacion;
  v_candidato UUID;
BEGIN
  IF v_actor IS NULL OR v_rol IS NULL OR v_rol NOT IN ('analista', 'admin') THEN
    RAISE EXCEPTION 'No autorizado' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_post FROM public.postulaciones_publicas WHERE id = p_postulacion_id FOR UPDATE;
  IF v_post.id IS NULL THEN
    RAISE EXCEPTION 'Postulación no encontrada' USING errcode = 'P0002';
  END IF;

  SELECT * INTO v_solicitud FROM public.solicitudes_evaluacion WHERE postulacion_id = p_postulacion_id;
  IF v_solicitud.id IS NOT NULL THEN
    RETURN v_solicitud;
  END IF;

  IF v_post.estado <> 'PENDIENTE' THEN
    RAISE EXCEPTION 'La postulación no está pendiente' USING errcode = 'P0001';
  END IF;

  -- Upsert atómico para evitar race conditions
  INSERT INTO public.candidatos (nombre_completo, origen)
  VALUES (v_post.nombre_completo, 'EXTERNO')
  ON CONFLICT (nombre_normalizado) DO UPDATE SET nombre_completo = excluded.nombre_completo
  RETURNING id INTO v_candidato;

  INSERT INTO public.solicitudes_evaluacion (
    candidato_id, postulacion_id, analista_id,
    reclutador_asignado, familia_cargo, nombre_cargo, ubicacion, ceco, origen, estado
  ) VALUES (
    v_candidato, v_post.id, v_actor,
    'Por asignar', v_post.familia_cargo, v_post.cargo_interes, 'Por definir', '00000', 'EXTERNO',
    'Evaluacion_Recibida'
  ) RETURNING * INTO v_solicitud;

  UPDATE public.postulaciones_publicas
     SET estado = 'ACEPTADA', decided_by = v_actor, decided_at = now()
   WHERE id = v_post.id;

  INSERT INTO public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id, postulacion_id, from_estado, to_estado)
  VALUES (v_actor, 'postulacion', v_post.id, 'aceptar', v_solicitud.id, v_post.id, 'PENDIENTE', 'ACEPTADA');

  RETURN v_solicitud;
END;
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
CREATE OR REPLACE FUNCTION public.guardar_evaluacion(
  p_solicitud_id uuid,
  p_notas text,
  p_competencias jsonb,
  p_evidencia text,
  p_sintesis text,
  p_fortalezas text,
  p_brechas text,
  p_ajuste ajuste_tipo DEFAULT NULL,
  p_actor uuid DEFAULT NULL
) RETURNS public.evaluaciones
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor uuid := coalesce(p_actor, auth.uid());
  v_rol rol_usuario := public.rol_actual();
  v_estado_solicitud estado_flujo_tipo;
  v_row public.evaluaciones;
BEGIN
  -- Validar autenticación y rol
  IF v_actor IS NULL OR v_rol IS NULL OR v_rol NOT IN ('evaluador', 'admin') THEN
    RAISE EXCEPTION 'No autorizado' USING errcode = 'P0001';
  END IF;

  -- Verificar estado de la solicitud
  SELECT estado INTO v_estado_solicitud
    FROM public.solicitudes_evaluacion
   WHERE id = p_solicitud_id AND deleted_at IS NULL;

  IF v_estado_solicitud IS NULL THEN
    RAISE EXCEPTION 'Solicitud no encontrada' USING errcode = 'P0002';
  END IF;

  -- Bloquear modificación de evaluaciones cuyo informe ya fue enviado
  IF v_estado_solicitud = 'Informe_Enviado' THEN
    RAISE EXCEPTION 'No se puede modificar una evaluación cuyo informe ya fue enviado' USING errcode = 'P0001';
  END IF;

  INSERT INTO public.evaluaciones (
    solicitud_id, evaluador_id, notas, competencias, evidencia, sintesis, fortalezas, brechas, ajuste, estado
  ) VALUES (
    p_solicitud_id, v_actor, coalesce(p_notas, ''), coalesce(p_competencias, '[]'::jsonb),
    coalesce(p_evidencia, ''), coalesce(p_sintesis, ''), coalesce(p_fortalezas, ''), coalesce(p_brechas, ''),
    p_ajuste, 'borrador'
  )
  ON CONFLICT (solicitud_id) DO UPDATE
    SET notas = EXCLUDED.notas,
        competencias = EXCLUDED.competencias,
        evidencia = EXCLUDED.evidencia,
        sintesis = EXCLUDED.sintesis,
        fortalezas = EXCLUDED.fortalezas,
        brechas = EXCLUDED.brechas,
        ajuste = EXCLUDED.ajuste,
        estado = 'borrador',
        evaluador_id = v_actor
  RETURNING * INTO v_row;

  UPDATE public.solicitudes_evaluacion
     SET evaluador_id = v_actor, ajuste = p_ajuste, version = version + 1
   WHERE id = p_solicitud_id;

  INSERT INTO public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id)
  VALUES (v_actor, 'evaluacion', v_row.id, 'guardar_borrador', p_solicitud_id);

  RETURN v_row;
END;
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
CREATE OR REPLACE FUNCTION public.purgar_postulaciones(
  p_ahora timestamptz DEFAULT now()
) RETURNS TABLE (expiradas bigint, anonimizadas bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_expiradas bigint;
  v_anonimizadas bigint;
BEGIN
  -- Expiración de postulaciones pendientes vencidas
  WITH cte_expiradas AS (
    UPDATE public.postulaciones_publicas
       SET estado = 'EXPIRADA',
           anonimizada_at = p_ahora,
           nombre_completo = left(nombre_completo, 2) || '***',
           correo_hash = 'anonimizado',
           ip_hash = 'anonimizado',
           cv_ref = NULL
     WHERE estado = 'PENDIENTE'
       AND expires_at < p_ahora
       AND anonimizada_at IS NULL
     RETURNING 1
  )
  SELECT count(*) INTO v_expiradas FROM cte_expiradas;

  -- Anonimización de postulaciones rechazadas tras 30 días
  WITH cte_anonimizadas AS (
    UPDATE public.postulaciones_publicas
       SET anonimizada_at = p_ahora,
           nombre_completo = left(nombre_completo, 2) || '***',
           correo_hash = 'anonimizado',
           ip_hash = 'anonimizado',
           cv_ref = NULL
     WHERE estado = 'RECHAZADA'
       AND coalesce(decided_at, created_at) < p_ahora - INTERVAL '30 days'
       AND anonimizada_at IS NULL
     RETURNING 1
  )
  SELECT count(*) INTO v_anonimizadas FROM cte_anonimizadas;

  RETURN QUERY SELECT v_expiradas, v_anonimizadas;
END;
$$;
