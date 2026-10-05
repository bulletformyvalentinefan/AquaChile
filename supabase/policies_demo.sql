-- ============================================================================
-- POLÍTICAS DEMO (TEMPORAL) — NO usar en producción.
-- Habilita lectura para el MVP con anon key mientras no hay auth/RLS real.
-- La RLS productiva (por analista/rol) es fase final (ERS §1.3).
-- Ejecutar tras schema.sql y seed.sql.
-- ============================================================================

-- Exposición al Data API (GRANT) + RLS con políticas de demo
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert on public.postulaciones_publicas to anon, authenticated;

-- Postulaciones públicas: el formulario inserta; el triaje demo lee.
drop policy if exists demo_read_postulaciones on public.postulaciones_publicas;
create policy demo_read_postulaciones on public.postulaciones_publicas
  for select to anon, authenticated using (true);

drop policy if exists demo_insert_postulaciones on public.postulaciones_publicas;
create policy demo_insert_postulaciones on public.postulaciones_publicas
  for insert to anon, authenticated with check (true);

-- Solicitudes internas: solo lectura en demo (escritura en fase final).
drop policy if exists demo_read_solicitudes on public.solicitudes_evaluacion;
create policy demo_read_solicitudes on public.solicitudes_evaluacion
  for select to anon, authenticated using (true);

-- Catálogos y auditoría: solo lectura.
drop policy if exists demo_read_familias on public.familias_cargo_plantillas;
create policy demo_read_familias on public.familias_cargo_plantillas
  for select to anon, authenticated using (true);

drop policy if exists demo_read_estados on public.estados_flujo;
create policy demo_read_estados on public.estados_flujo
  for select to anon, authenticated using (true);

drop policy if exists demo_read_candidatos on public.candidatos;
create policy demo_read_candidatos on public.candidatos
  for select to anon, authenticated using (true);

drop policy if exists demo_read_eventos on public.eventos;
create policy demo_read_eventos on public.eventos
  for select to anon, authenticated using (true);
