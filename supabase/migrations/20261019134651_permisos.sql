-- 0008 · Permisos (GRANT/REVOKE)
-- El portal público no usa el Data API: entra por la API Go con service_role.
-- Por eso se revoca el acceso de anon y se habilita authenticated bajo RLS.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- anon no lee ni escribe tablas de negocio.
revoke all on all tables in schema public from anon;

-- authenticated opera bajo RLS (las políticas deciden fila por fila).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- service_role (API Go) puede operar; igual conviene el grant explícito.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Las funciones son la vía de escritura crítica: fuera del alcance de anon/PUBLIC.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- Revocar purga pública/autenticada y dejarla solo para service_role (Cron)
REVOKE EXECUTE ON FUNCTION public.purgar_postulaciones(TIMESTAMPTZ) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.purgar_postulaciones(TIMESTAMPTZ) TO service_role;