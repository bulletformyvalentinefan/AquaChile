# CONTEXTO — AquaChile Evaluación Psicolaboral (única fuente IA)

> **Nota 2026-11-01:** documento de contexto y diseño. La implementación vigente es Express + React + PostgreSQL/Supabase + k3s; la Vía 2 M365 sigue fuera del MVP desplegado. Ver [`SPRINTS.md`](../entregas/SPRINTS.md).
>
> Solución en doble vía (PPT VcM Duoc): Vía 1 MVP académico sin licencias (nota segura) · Vía 2 híbrida M365 premium (extensión).
> Stack Vía 1: React + Go + Supabase free. Stack Vía 2: + M365 Graph + Copilot Studio dev (requiere sandbox E5).
> Condensado de: Anexo 8 pág, Caso DSY1104, PPT VcM 7 slides (volcado y eliminado), transcripción 09-09-2026 (Crisóstomo/Bustamante 17m57s),
> Excel control (~17 filas), Planner 4 cols (466 completadas), docs/00-11 + system-prompt + ADR-001/002/003,
> inspiracion/00-06 + fixture Marcos T. + Documento Maestro v1.0. Detalle técnico en `ARQUITECTURA.md`, flujo en `FLUJO.md`.

## 1. Problema (AS-IS real)

AquaChile (Puerto Montt, IX a Magallanes: genética → agua dulce → mar → plantas → comercialización) evalúa talento en Reclutamiento y Selección con etapa psicolaboral manual:
1. Analista llena Forms **12 campos exactos**: 1) Reclutador (Belén del Río, Camila Muñoz, Carolina Hott, Cristóbal Bunster, Daniela Machuca) · 2) Nombre candidato/a · 3) Origen (externo/interno) · 4) Familia cargo (**catálogo 14 canónico**: operativo, operativo calificado, operativo calificado AM, administrativo, técnico B C, técnico A, profesional B C, profesional A, profesional B, supervisor A, jefatura, subgerente, gerente, gerente de unidad) · 5) Nombre del cargo · 6) Ubicación · 7) Requiere referencias (sí/no) · 8) CECO · 9) Adjuntar CV · 10) Adjuntar descriptor (pregunta no anónima) · 11) Aspectos a indagar (funciones, confidencialidad, énfasis competencia, liderazgo…) · 12) ¿Es referido? (solo externos, sí/no).
2. Todo cae al Excel control de **19 columnas**: `ID | mes | EV IN-EX (interno/externo) | reclutador | nombre candidato | origen | familia cargo | nombre cargo | ubicación (oficina central, planta Magallanes, planta Calbuco) | unidad (corporativo, industrial, otros producción) | requiere referencia (sí/no) | CECO | fecha entrevista | fecha envío informe | categoría del evaluado (Recomendado / Recomendado con observaciones / No recomendado)` + Planner `planner.cloud.microsoft` vista Panel Kanban con 4 etapas `Evaluación Recibida → Entrevista Agendada → Entrevista Realizada → Informe enviado`; cards con texto (`Entrevista será coordinada para 11/09`, `Entrevista coordinada para 9/09 a las 12:30`), asignados (`J`, `IA`, María Victoria Bustamante); completadas colapsables con flecha (`466 Tareas completadas`).
3. Ejemplo real (transcripción 11:08–15:02): solicitud **Gosman Radatz** (externo, operario calificado, operador de máquina, planta Puerto Natales) → MV abre CV, llama, agenda Teams, crea carpeta manual `Camila Muñoz / septiembre / Marcos Fonseca` (patrón `analista/mes/candidato`), sube CV + Informe.xlsx + Pauta.docx por familia, entrevista con transcripción + notas Word, sube todo a su agente Copilot que redacta, y **pega celda a celda** (competencias → criterio/fortalezas/oportunidades), descarga, envía por correo y mueve Planner.
4. PowerBI alimentado del Excel (**755 evaluados**): donut categoría (Recomendado 508/67%, Con observaciones 133/18%, No recomendado 114/15%) · barras por familia int/ext (azul oscuro/naranja), top >100: Técnico B C, Operario Calificado AM, Profesional B C · tabla por reclutador (Javiera Zabaleta 123, Camila Muñoz 108, Belén del Río 107, Cristóbal Bunster 105) · mensual mar–ago 2026 (peak junio ~200) · gauge **timing promedio 2 días** solicitud→envío (escala 0–4).
5. Requisito de MV (16:45): **confidencialidad — solo el equipo de reclutamiento** puede ver la información (internos/externos). Guía de Marcelo: tabla propia filtrable/buscable/editable es lo abordable; integrarse a cuentas/APIs M365 complejiza (necesita accesos).

Dolor: trabajo administrativo que quita tiempo clínico y agilidad; todo segmentado (Forms, Excel, Planner, correo, Teams, Copilot) sin un lugar único. Crear carpetas por botón lo hace cualquiera y Teams ya transcribe: no es diferenciador.

Roles (PPT slide 5): **Analista** (registra candidatos, genera solicitudes, asigna cargo; ve solo las suyas) · **Profesional Evaluador** (consulta asignadas, revisa antecedentes, registra evaluación, actualiza estado; único que aprueba/envía) · **Jefatura** (solo lectura + métricas). Detalle y mapeo de estados en `ARQUITECTURA.md §2`.

## 2. Lo que haremos — Arquitectura Híbrida ganadora (4 fases)

No sacamos a AquaChile de M365 (siguen Teams/Excel/SharePoint). Nuestra web es capa de trazabilidad y gobernanza que orquesta trabajo pesado.

**Fase 1 — Aprovisionamiento Zero-Touch (primero):** Forms → `POST /webhooks/forms {responseId,candidate_name,job_family,job_title,cv_url,analyst_email}` (idempotente responseId) → Go crea carpeta `Apellido_Nombre - Cargo` (`POST /drives/{id}/root/children`), guarda CV (`PUT ...:/CV.pdf:/content`), clona Informe.xlsx + Pauta.docx por familia (`POST /items/{template}/copy` 202 + poll 30x2s) → `LISTO_PARA_ENTREVISTA`. Cero carpetas manuales.

**Fase 2 — Asistente vivo (Copilot Studio dev):** Teams nativo, sin grabar pantalla. Agente lateral lee transcripción viva y sugiere repreguntas STAR por pauta familia. Solo sugiere, nunca escribe Excel. Fallback si dev cae: mismas sugerencias en nuestra web.

**Fase 3 — Inyección IA (gran diferenciador):** VTT limpio timestamps + Word → LLM Azure OpenAI GPT-4o `temp 0.2 json_schema` → `{sintesis,fortalezas,brechas,ajuste_cargo ALTO/MEDIO/BAJO}` validado schema → Go hace `PATCH .../workbook/worksheets('Informe')/range(address='B14:D14') {values:[[texto]]}` por `cell_mapping`. Solo values, no formato. Pre-llena respetando formato corporativo. Si sin evidencia → `brechas:["Evidencia insuficiente..."]`, no inventa. Cada juicio con cita.

**Fase 4 — Consola Human-in-the-Loop (MVP Duoc):** React18+Vite+TS+TanStack+Tailwind en k3s + Supabase Realtime. Kanban + tabla `nombre|cargo|familia|estado|folder|updated_at`, filtros `status/familia/q`, ERROR expandible, detalle 2 col (meta+links vs síntesis editables), preview `embedLink` (no Excel editable), `Aprobar y Enviar` (solo psicólogo) → `POST /users/seleccion@empresa.cl/sendMail` (adjunto o link si >3MB) → `COMPLETADO_ENVIADO` + `PATCH /planner/tasks/{id} {percentComplete:100}`. Jefatura solo lectura. Frontend nunca escribe status directo. **Agenda:** apartado `Próximas reuniones` espejo Planner vía Graph (`GET /planner/tasks/buckets`, `start/dueDateTime`), lista hoy→7 días + `Por agendar` con alerta SLA, acciones vía Go.

## 3. Datos / APIs / Reglas (modelo normalizado v1.0)

Modelo (Supabase PG15, solo metadata/URLs; blobs en SP — ver `ARQUITECTURA.md §3-4`): `candidatos(id,nombre_completo,origen Interno/Externo)` (talent pool, deduplicación) + `solicitudes_evaluacion(id,candidato_id,analista_solicitante,reclutador_asignado,familia_cargo_id,nombre_cargo,ubicacion,unidad,ceco,sharepoint_folder_url,estado_id,fechas solicitud/entrevista/envio,timing,categoria,cv/excel/word/transcript_item_id,llm_output,error_code/detail)` + `familias_cargo_plantillas(id,nombre_familia,template_excel/word_id,cell_mapping)` + `estados_flujo(Evaluacion_Recibida,Entrevista_Agendada,Entrevista_Realizada,Informe_Enviado)` + `eventos(solicitud_id,from/to,actor,payload)`.

Endpoints Go/Render stateless: `POST /webhooks/forms`, `POST /evaluaciones/{id}/procesar {transcript,word}`, `POST /evaluaciones/{id}/aprobar`, `GET /evaluaciones`, `GET /evaluaciones/{id}`, `GET /metricas`, `GET /health`. Drive completo (listar, upload session >4MB, mover/renombrar, papelera, links, versiones, delta): ver `ARQUITECTURA.md §4`.

Reglas: normalizar job_family trim/case/sin acentos; VTT<50 → TRANSCRIPCION_INCOMPLETA; Word vacío warning; CELL_MAPPING_INVALID si rango no existe; Graph 429/5xx backoff 3; solo psicólogo aprueba; mail idempotente por solicitud. Errores: FAMILIA_NO_CATALOGADA, CV_ILEGIBLE, TRANSCRIPCION_INCOMPLETA, CELL_MAPPING_INVALID, GRAPH_429/5xx, LLM_SCHEMA_INVALID.

Resiliencia UI: CV ilegible → amarilla (revisión manual) · familia no detectada → naranja + plantilla genérica (pide mapeo) · sin transcripción → roja “Falta evidencia” (no inventa, completa desde Word).

Diferenciadores pro incluidos: kit STAR versionado por familia, scorecard con evidencia citada, SLA/alerta si estanca, deduplicación + talent pool (no re-evaluar de cero), calibración entre evaluadores, auditoría total.

## 4. Seguridad / despliegue / obs / costo

Entra ID Client Credentials (`Files.ReadWrite.All Sites.ReadWrite.All Mail.Send`, consent admin), secretos solo en Kubernetes Secrets/Key Vault, nunca repo. Sandbox E5 dev aislado. RLS futuro por analyst_email/rol. Rotación 90d. Rate limit /webhooks por IP PA. Merge main → GitHub Actions publica imágenes en GHCR + `supabase db push`. Vars solo nombres: VITE_SUPABASE_*, AZURE_TENANT/CLIENT_ID/SECRET, GRAPH_DRIVE_ID/SENDER, SUPABASE_URL/SERVICE_KEY. Métricas: lead time por familia, tiempo por etapa, tasa ERROR, throughput. Alertas: GRAPH_429>10/h, LLM_INVALID>5/d. Regla oro: >€50/mes descartado (Supabase free, k3s, OpenAI pay-per-token).

## 5. Plan y bloqueantes

Orden: Fase1 expediente auto → Fase3 inyección + scorecard evidencia → Fase2 Copilot dev → Fase4 consola/cierre. Gantt DSY1104 S4(14/09)-S15(30/11): Hito1 frontend 12-17/oct, Hito2 integración 23-28/nov, Hito3 desplegado 30/nov-5/dic. Flujo demo: registro → solicitud → evaluación → estado → consulta.

Falta (bloquea Etapa2): 1 plantilla anonimizada + rangos exactos por familia, catálogo oficial (Prof A/B/C, Técnico, Operario, Supervisor B, Jefatura…), driveId + seleccion@ prueba + consent, fixture Marcos T. Supervisor APTO como seed. No subir PII a repo público.
