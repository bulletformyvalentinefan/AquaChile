# CHECKLIST — Bloqueantes Etapa2 (F3 inyección real)

> Fuente: `docs/arquitectura/CONTEXTO.md §5` + `docs/arquitectura/ARQUITECTURA.md §3-4` + `docs/arquitectura/FLUJO.md §4`. Sin esto, Vía 1 funciona, F3 no.

## A. Imprescindibles (bloquean código Go + Graph)

- [ ] **1 plantilla anonimizada por familia (mínimo 1 para demo)**
  - Recibir: `Informe.xlsx` + `Pauta.docx` sin PII, sin logos sensibles si no hay permiso.
  - Registrar: `template_excel_id`, `template_word_id` por `familias_cargo_plantillas`.
  - Fallback actual: plantilla genérica + etiqueta naranja (no bloquea demo, sí bloquea nota máxima).

- [ ] **Rangos exactos `cell_mapping` por familia**
  - Formato: `{"sintesis":"Informe!B14","fortalezas":"Informe!B20:D25",...}`.
  - Validar: rango existe, solo `values`, sin romper formato. Error tipificado `CELL_MAPPING_INVALID`.
  - Sin esto NO codificar `PATCH /workbook/worksheets/range`.

- [ ] **Catálogo oficial 14 familias validado**
  - Cotejar lista `docs/arquitectura/CONTEXTO.md` (operativo → gerente de unidad) contra RRHH. Fijar normalización trim/case/sin acentos.
  - Definir `FAMILIA_NO_CATALOGADA` → plantilla genérica.

- [ ] **Tenant sandbox E5 dev aislado**
  - Obtener: `GRAPH_DRIVE_ID` biblioteca Reclutamiento + `driveId` carpeta plantillas.
  - Obtener: cuenta prueba `seleccion@*.onmicrosoft.com` + consent admin `Files.ReadWrite.All Sites.ReadWrite.All Mail.Send`.
  - Validar en Graph Explorer: listar, subir ≤4MB, upload session, copy 202+poll Location, PATCH rango, sendMail, planner tasks. Guardar `request-id` de cada prueba.
  - Prohibido: tenant productivo, PII real en repo.

- [ ] **Fixture Marcos T. Supervisor APTO como seed**
  - Crear: CV falso 1 pág + VTT limpio >50 chars con citas + Word con notas + JSON LLM esperado `{sintesis,fortalezas,brechas,ajuste_cargo}`.
  - Usar para test E2E: `POST /evaluaciones/{id}/procesar` → PATCH Excel → `PENDIENTE_VALIDACION`.

## B. Evidencia para demo (rescatar o recrear anonimizado)

- [ ] **Excel control ~17 filas anonimizadas** — solo 19 columnas schema actual; se necesitan filas falsas para calibrar métricas vs 755.
- [ ] **Transcripción 09-09-2026 (17m57s)** — solo snippets Gosman Radatz + requisito MV 16:45; recrear VTT fixture con timestamps `00:00:00 -->` para probar limpieza.
- [ ] **PPT VcM 7 slides** — volcado y eliminado; rescatar PDF o re-exportar 1 slide arquitectura 3 capas para anexar a memoria.
- [ ] **Anexo 8 pág + Caso DSY1104** — verificar si Duoc los pide en entrega; si no, archivar referencia.

## C. Trazabilidad (recrear en repo, 1 tarde)

- [ ] `docs/ADR-001` (SharePoint biblioteca vs OneDrive) — decisión ya tomada en `docs/arquitectura/ARQUITECTURA.md:6`, solo formalizar.
- [ ] `docs/ADR-002` (sync delta poll 2-5min vs webhooks) + `ADR-003` (borrado a papelera 93d, jamás duro).
- [ ] `docs/system-prompt.md` LLM `temp 0.2 json_schema` + regla `Evidencia insuficiente, no inventa` + citas obligatorias.
- [ ] `inspiracion/` capturas: Planner 4 cols, PowerBI 5 visuales, Teams transcript — solo screenshots sin PII.

## D. Secretos y ops (antes de `supabase db push`)

- [ ] Vaults: `AZURE_TENANT/CLIENT_ID/SECRET, GRAPH_DRIVE_ID/SENDER, SUPABASE_URL/SERVICE_KEY, VITE_SUPABASE_*` — solo nombres en repo, nunca valores.
- [ ] Rotación 90d + RLS por `analista_solicitante`/rol + rate limit `/webhooks` por IP.
- [ ] Alertas: `GRAPH_429>10/h, LLM_INVALID>5/d`. Métricas: lead time por familia, tiempo por etapa, tasa ERROR, throughput.

## Orden sugerido (1 semana)

1. Sandbox + driveId + seleccion@ (día 1-2, depende de admin TI).
2. 1 plantilla + cell_mapping + fixture Marcos T. (día 3-4, depende de MV).
3. ADR + system-prompt + fixtures anonimizados (día 5, autónomo).
4. Validación Graph Explorer → recién ahí codificar Go F1/F3.

**Regla oro:** sin A completo, no prometer inyección real en demo; mostrar fallback `Falta evidencia / Familia no detectada` de `web.html`.
