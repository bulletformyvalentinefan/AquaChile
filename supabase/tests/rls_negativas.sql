-- ============================================================================
-- Pruebas negativas de RLS — AquaChile
--
-- Ejecutar contra el proyecto de PRUEBAS con usuarios demo ya provisionados.
-- No se ejecuta en CI por ahora (requiere Postgres/Supabase con datos).
--
-- Preparación:
--   1) Crear en Auth: anon-no-aplica, ana@demo.cl, eva@demo.cl, jefe@demo.cl.
--   2) Ejecutar (como postgres):
--        select public.provisionar_usuario('ana@demo.cl',  'Ana Analista',  'analista');
--        select public.provisionar_usuario('eva@demo.cl',  'Eva Evaluadora','evaluador');
--        select public.provisionar_usuario('jefe@demo.cl', 'Juan Jefatura', 'jefatura');
--   3) Ajustar los UUID de abajo a los reales de esas cuentas.
--
-- Las aserciones usan `set local role authenticated` +
-- `request.jwt.claims` para simular la sesión, y revierten al final.
-- ============================================================================

begin;

-- UUID de las cuentas demo (reemplazar por los reales del proyecto).
\set ana  '00000000-0000-0000-0000-0000000000a1'
\set eva  '00000000-0000-0000-0000-0000000000e1'
\set jefe '00000000-0000-0000-0000-0000000000j1'

-- 1) anon no puede leer solicitudes -------------------------------------------
set local role anon;
do $$
begin
  begin
    perform count(*) from public.solicitudes_evaluacion;
    raise exception 'FALLO: anon pudo leer solicitudes';
  exception
    when insufficient_privilege then
      raise notice 'OK: anon sin permisos sobre solicitudes';
  end;
end $$;
reset role;

-- 2) evaluador sin asignación no ve la solicitud de otra persona --------------
set local role authenticated;
set local request.jwt.claims = format('{"sub":"%s"}', :'eva');
do $$
begin
  if exists (select 1 from public.solicitudes_evaluacion) then
    raise exception 'FALLO: evaluador sin asignación vio solicitudes';
  end if;
  raise notice 'OK: evaluador sin asignación no ve solicitudes';
end $$;
reset role;

-- 3) jefatura puede leer pero no escribir evaluaciones ------------------------
set local role authenticated;
set local request.jwt.claims = format('{"sub":"%s"}', :'jefe');
do $$
begin
  begin
    update public.evaluaciones set notas = 'x';
    if found then
      raise exception 'FALLO: jefatura escribió una evaluación';
    end if;
    raise notice 'OK: jefatura no puede escribir evaluaciones';
  exception
    when insufficient_privilege then
      raise notice 'OK: jefatura sin permiso de escritura en evaluaciones';
  end;
end $$;
reset role;

rollback;
