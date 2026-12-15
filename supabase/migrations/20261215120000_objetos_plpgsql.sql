-- Objetos PL/pgSQL del módulo de reclutamiento.
-- Equivalencias con PL/SQL de Oracle:
--   RECORD   -> variables `record` y `tabla%rowtype`
--   VARRAY   -> arreglos nativos (`uuid[]`, `text[]`) recorridos con FOREACH
--   PACKAGE  -> esquema `pkg_reclutamiento` que agrupa funciones y procedimientos
--   NO_DATA_FOUND / unique_violation -> excepciones predefinidas
--   AQ001, AQ002 -> excepciones definidas por el usuario (SQLSTATE propios)

-- 1) Control de acceso: intentos fallidos y bloqueo ------------------------
-- Los usuarios son ficticios. La clave demo se guarda con SHA-256 (solo demo).
alter table public.usuarios
  add column if not exists clave_hash         text    not null default encode(sha256(convert_to('demo1234', 'UTF8')), 'hex'),
  add column if not exists intentos_fallidos  int     not null default 0,
  add column if not exists bloqueado          boolean not null default false;

-- TRIGGER: bloquea la cuenta al llegar a 3 intentos fallidos.
create or replace function public.bloquear_cuenta_por_intentos()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.intentos_fallidos >= 3 then
    new.bloqueado := true;
  end if;
  return new;
end;
$$;

drop trigger if exists usuarios_bloqueo_intentos on public.usuarios;
create trigger usuarios_bloqueo_intentos
before update of intentos_fallidos on public.usuarios
for each row execute function public.bloquear_cuenta_por_intentos();

-- 2) "Package" ------------------------------------------------------------
create schema if not exists pkg_reclutamiento;
revoke all on schema pkg_reclutamiento from public;

-- FUNCIÓN: inicia sesión y devuelve el estado. No lanza excepción cuando la
-- clave es incorrecta, porque la excepción revertiría el conteo del intento.
create or replace function pkg_reclutamiento.iniciar_sesion(p_correo text, p_clave text)
returns table (r_estado text, r_id uuid, r_nombre text, r_correo text, r_rol text, r_intentos_restantes int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario public.usuarios%rowtype;   -- equivalente a un RECORD de tabla
  v_hash    text := encode(sha256(convert_to(coalesce(p_clave, ''), 'UTF8')), 'hex');
begin
  -- STRICT lanza NO_DATA_FOUND (excepción predefinida) si el correo no existe.
  select * into strict v_usuario
    from public.usuarios u
   where u.correo = lower(trim(p_correo))
   for update;

  if v_usuario.bloqueado then
    return query select 'bloqueado', null::uuid, null::text, null::text, null::text, 0;
    return;
  end if;

  if v_usuario.clave_hash <> v_hash then
    update public.usuarios u
       set intentos_fallidos = u.intentos_fallidos + 1
     where u.id = v_usuario.id
     returning u.intentos_fallidos, u.bloqueado into v_usuario.intentos_fallidos, v_usuario.bloqueado;

    return query select case when v_usuario.bloqueado then 'bloqueado' else 'clave_incorrecta' end,
                        null::uuid, null::text, null::text, null::text,
                        greatest(3 - v_usuario.intentos_fallidos, 0);
    return;
  end if;

  update public.usuarios u set intentos_fallidos = 0 where u.id = v_usuario.id;
  return query select 'ok', v_usuario.id, v_usuario.nombre, v_usuario.correo, v_usuario.rol, 3;

exception
  when no_data_found then
    return query select 'inexistente', null::uuid, null::text, null::text, null::text, 0;
end;
$$;

-- PROCEDIMIENTO: desbloquea una cuenta (uso del administrador).
create or replace procedure pkg_reclutamiento.desbloquear_usuario(p_usuario_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.usuarios
     set bloqueado = false, intentos_fallidos = 0
   where id = p_usuario_id;
  if not found then
    raise exception 'El usuario % no existe', p_usuario_id using errcode = 'AQ004';
  end if;
end;
$$;

-- FUNCIÓN: puntaje promedio (0-100) de las evaluaciones completadas.
-- Lanza una excepción definida por el usuario si no hay evaluaciones.
create or replace function pkg_reclutamiento.puntaje_candidato(p_candidato_id uuid)
returns numeric
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  v_puntaje numeric;
  v_total   int;
begin
  select avg(case e.resultado
               when 'Recomendado' then 100
               when 'Recomendado con observaciones' then 70
               else 30
             end),
         count(*)
    into v_puntaje, v_total
    from public.evaluaciones e
    join public.solicitudes s on s.id = e.solicitud_id
   where s.candidato_id = p_candidato_id
     and e.estado = 'Completada';

  if v_total = 0 then
    raise exception 'El candidato % no tiene evaluaciones completadas', p_candidato_id
      using errcode = 'AQ002';
  end if;
  return round(v_puntaje, 1);
end;
$$;

-- FUNCIÓN con dos cursores anidados (uno con parámetro) y arreglos:
-- reporte por familia y cargo con nombres y puntaje promedio.
create or replace function pkg_reclutamiento.reporte_por_familia()
returns table (familia text, cargo text, candidatos int, evaluados int, puntaje_promedio numeric, nombres text[])
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  c_familias cursor for
    select distinct c.familia as fam from public.candidatos c order by 1;
  c_cargos cursor (p_familia text) for
    select c.cargo as car,
           array_agg(c.id order by c.nombre)     as ids,      -- "VARRAY" de ids
           array_agg(c.nombre order by c.nombre) as nombres   -- "VARRAY" de nombres
      from public.candidatos c
     where c.familia = p_familia
     group by c.cargo
     order by c.cargo;
  r_fam   record;
  r_cargo record;
  v_id    uuid;
  v_suma  numeric;
  v_n     int;
begin
  for r_fam in c_familias loop
    for r_cargo in c_cargos(r_fam.fam) loop
      v_suma := 0;
      v_n := 0;
      foreach v_id in array r_cargo.ids loop
        begin
          v_suma := v_suma + pkg_reclutamiento.puntaje_candidato(v_id);
          v_n := v_n + 1;
        exception
          when sqlstate 'AQ002' then null;  -- sin evaluaciones: no suma
        end;
      end loop;

      familia := r_fam.fam;
      cargo := r_cargo.car;
      candidatos := coalesce(array_length(r_cargo.ids, 1), 0);
      evaluados := v_n;
      puntaje_promedio := case when v_n > 0 then round(v_suma / v_n, 1) end;
      nombres := r_cargo.nombres;
      return next;
    end loop;
  end loop;
end;
$$;

-- PROCEDIMIENTO masivo: acepta las postulaciones pendientes, familia por
-- familia (cursor externo) y postulación por postulación (cursor con parámetro).
-- Crea el candidato y su solicitud; si el correo ya existe como candidato
-- (unique_violation) solo marca la postulación como rechazada.
create or replace procedure pkg_reclutamiento.aceptar_postulaciones_pendientes(
  p_familia    text default null,
  inout p_aceptadas int default 0,
  inout p_omitidas  int default 0
)
language plpgsql
set search_path = public, pg_temp
as $$
declare
  c_familias cursor (p_f text) for
    select distinct p.familia as fam
      from public.postulaciones p
     where p.estado = 'Pendiente' and (p_f is null or p.familia = p_f)
     order by 1;
  c_pendientes cursor (p_fam text) for
    select * from public.postulaciones p
     where p.estado = 'Pendiente' and p.familia = p_fam
     order by p.creado_en;
  r_fam       record;
  r_post      public.postulaciones%rowtype;
  v_candidato uuid;
begin
  p_aceptadas := 0;
  p_omitidas := 0;

  for r_fam in c_familias(p_familia) loop
    for r_post in c_pendientes(r_fam.fam) loop
      begin
        insert into public.candidatos (nombre, correo, telefono, cargo, familia)
        values (r_post.nombre, r_post.correo, r_post.telefono, r_post.cargo, r_post.familia)
        returning id into v_candidato;

        insert into public.solicitudes (candidato_id, cargo, familia, observaciones)
        values (v_candidato, r_post.cargo, r_post.familia, 'Aceptada en lote desde postulaciones.');

        update public.postulaciones set estado = 'Aceptada', actualizado_en = now() where id = r_post.id;
        p_aceptadas := p_aceptadas + 1;
      exception
        when unique_violation then
          update public.postulaciones set estado = 'Rechazada', actualizado_en = now() where id = r_post.id;
          p_omitidas := p_omitidas + 1;
      end;
    end loop;
  end loop;
end;
$$;

-- El backend usa la conexión Postgres directa; ningún rol público ejecuta esto.
revoke all on all functions in schema pkg_reclutamiento from public;
revoke all on all procedures in schema pkg_reclutamiento from public;
