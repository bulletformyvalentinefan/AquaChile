-- ============================================================================
-- POLÍTICAS DEMO (AJUSTADO PARA MVP)
-- ============================================================================

-- Permisos del Data API (GRANT)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;

-- Otorgar permisos de escritura necesarios para flujos persistidos en demo
GRANT INSERT, UPDATE ON public.postulaciones_publicas TO anon, authenticated;
GRANT INSERT, UPDATE ON public.solicitudes_evaluacion TO anon, authenticated;
GRANT INSERT, UPDATE ON public.candidatos TO anon, authenticated;
GRANT INSERT ON public.eventos TO anon, authenticated;

-- Políticas de Lectura (SELECT)
DROP POLICY IF EXISTS demo_read_postulaciones ON public.postulaciones_publicas;
CREATE POLICY demo_read_postulaciones ON public.postulaciones_publicas FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS demo_read_solicitudes ON public.solicitudes_evaluacion;
CREATE POLICY demo_read_solicitudes ON public.solicitudes_evaluacion FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS demo_read_familias ON public.familias_cargo_plantillas;
CREATE POLICY demo_read_familias ON public.familias_cargo_plantillas FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS demo_read_estados ON public.estados_flujo;
CREATE POLICY demo_read_estados ON public.estados_flujo FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS demo_read_candidatos ON public.candidatos;
CREATE POLICY demo_read_candidatos ON public.candidatos FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS demo_read_eventos ON public.eventos;
CREATE POLICY demo_read_eventos ON public.eventos FOR SELECT TO anon, authenticated USING (true);

-- Políticas de Escritura (INSERT / UPDATE) para pruebas MVP
DROP POLICY IF EXISTS demo_insert_postulaciones ON public.postulaciones_publicas;
CREATE POLICY demo_insert_postulaciones ON public.postulaciones_publicas FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS demo_write_solicitudes ON public.solicitudes_evaluacion;
CREATE POLICY demo_write_solicitudes ON public.solicitudes_evaluacion FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS demo_write_candidatos ON public.candidatos;
CREATE POLICY demo_write_candidatos ON public.candidatos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS demo_insert_eventos ON public.eventos;
CREATE POLICY demo_insert_eventos ON public.eventos FOR INSERT TO anon, authenticated WITH CHECK (true);