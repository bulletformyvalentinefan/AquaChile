# FLUJO — Lo que vamos a construir (documentación)

> **Nota 2026-11-20:** este documento conserva el flujo objetivo histórico (incluye Vía 2 M365). La implementación vigente es Express + React + PostgreSQL/Supabase + k3s y ya cubre Planner/SharePoint/Teams/Exchange de Microsoft 365 en sus fases 1–3; siguen pendientes el SSO, las plantillas/cell mapping y la importación delta. Ver [`ARQUITECTURA.md`](ARQUITECTURA.md), [`DOCUMENTOS_Y_SHAREPOINT.md`](DOCUMENTOS_Y_SHAREPOINT.md) y [`PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md) §22.
>
> Flujo definitivo AquaChile. Orquesta M365 desde web propia (React + Go + Supabase). Elimina trabajo manual de M.V. Bustamante sin sacar a la empresa de Teams/Excel/SharePoint. Ver `../archivo/CONTEXTO.md` y `ARQUITECTURA.md §2-4` (contrato Drive/estados).

## 1. Captura de la Solicitud (inicio)

Analista en Forms (o form web espejo) registra los 12 campos exactos: reclutador (lista 5) · nombre candidato/a · origen externo/interno · familia (catálogo 14) · nombre del cargo · ubicación · requiere referencias sí/no · CECO · CV adjunto · descriptor adjunto (no anónimo) · aspectos a indagar · referido solo-externos sí/no.
Sistema captura evento:
- `POST /webhooks/forms {responseId + 12 campos}` idempotente por `responseId`.
- Guarda `candidatos` (deduplica por nombre) + `solicitudes_evaluacion Evaluacion_Recibida` + fila espejo de las 19 columnas Excel + `eventos` → alimenta web.
- Notificación al correo de MV + Planner `Evaluación Recibida` con card `Nombre + Entrevista será coordinada para DD/MM` para que analista vea estado inicial.
- Si `familia` no existe → plantilla genérica + etiqueta naranja “Familia no detectada” (pide mapeo), no colapsa.

## 2. Aprovisionamiento Zero-Touch (Etapa 1)

Backend detecta nuevo candidato y en silencio contra OneDrive/SharePoint vía Graph:
- `POST /drives/{id}/root/children {"name":"Apellido_Nombre - Cargo","folder":{}}`.
- `PUT ...:/CV_{Nombre}.pdf:/content` (<250MB).
- Lee `familia` y clona plantillas correctas: `POST /items/{templateExcel}/copy` + `POST /items/{templateWord}/copy` (202 + poll Location 30x2s).
- `UPDATE LISTO_PARA_ENTREVISTA` + `folder_url` en DB + Realtime a web.
Psicóloga llega a su nube y ya tiene carpeta + CV + Informe.xlsx + Pauta.docx listos. Cero búsqueda/creación manual.

## 3. Entrevista + Asistente Nativo en Vivo (Etapa 3)

- Sesión en Teams con transcripción automática ON (nube M365, nada invasivo, sin captar micrófono paralelo).
- Agente Copilot Studio (dev) en panel lateral Teams: lee transcripción viva, sugiere repreguntas STAR por pauta de esa familia y orienta si respuesta ambigua. Solo sugiere.
- Psicóloga toma notas en Pauta Word de la carpeta.
- Fallback: si dev cae en demo, mismas sugerencias STAR servidas desde nuestra web con igual pauta versionada.

## 4. Vaciado Automático — Fin del Copy/Paste (Etapa 2, diferenciador)

Al terminar quedan en carpeta: transcripción `.vtt` + Word con apuntes.
- Go hace `GET .../items/{vtt}/content` + `GET .../items/{word}/content`, limpia timestamps `00:00:00 -->`.
- Si VTT <50 chars → `TRANSCRIPCION_INCOMPLETA`; Word vacío → warning, no bloquea.
- LLM GPT-4o `temp 0.2 json_schema` → `{sintesis,fortalezas,brechas,ajuste_cargo}` validado schema. Sin evidencia → `brechas:["Evidencia insuficiente..."]`, no inventa. Cada juicio con cita.
- Go escribe programático: `PATCH .../items/{excel}/workbook/worksheets('Informe')/range(address='B14:D14') {"values":[[texto]]}` repetido por campo según `plantillas_mapeo.cell_mapping`. Solo `values`, formato intacto. Si rango no existe → `CELL_MAPPING_INVALID`.
- `UPDATE PENDIENTE_VALIDACION`. Informe pre-llenado, cero copy/paste.

## 5. Consola Web, Auditoría y Cierre

Psicóloga entra a React (k3s, Realtime):
- Dashboard kanban + tabla `nombre|cargo|familia|estado|folder|updated_at`, filtros `status/familia/q`, semáforo `APTO/MEDIO/BAJO`, banner ERROR expandible.
- Detalle 2 col: izq metadata + links SP (preview `embedLink`, no Excel editable) + der `sintesis/fortalezas/brechas/ajuste` editables pre-aprobación.
- Botón `Aprobar y Enviar` (sticky en detalle + acción rápida en tarjeta kanban solo si `PENDIENTE_VALIDACION`, rol psicólogo, con confirm + muestra destinatario): `POST /evaluaciones/{id}/aprobar` → `GET` Excel final → `POST /users/seleccion@empresa.cl/sendMail` (adjunto o link si >3MB) → `COMPLETADO_ENVIADO` + `eventos.actor` → `PATCH /planner/tasks/{id} {percentComplete:100}` (columna Informe enviado). Frontend nunca escribe status directo. Jefatura solo lectura.
- Métricas sin Excel manual: lead time por familia, tiempo por etapa, tasa ERROR, throughput.
- Volumen (755 evaluados): Panel/Cuadrícula/Calendario, búsqueda Ctrl+K con debounce, filtros familia (14)/estado/reclutador/categoría, tabla paginada 25–200 (máx 200), columnas con ventana de 30 + “mostrar más” (virtualización), tarjetas escaneables (nombre/cargo/chips/avatare/SLA>2 días), WIP limit con alerta, densidad cómoda/compacta. Solo se pinta lo visible. Métricas estilo PowerBI: donut categoría, barras familia int/ext, tabla reclutador, mensual mar–ago, gauge timing 2 días.

## 6. Agenda / Próximas reuniones (espejo Planner)

Apartado web `Próximas reuniones` que espeja Planner `Status Evaluaciones` vía Graph, no agenda paralela:
- Fuente: `GET /planner/tasks` + `GET /planner/buckets` del plan existente (4 buckets `Evaluación Recibida/Entrevista Agendada/Entrevista Realizada/Informe enviado`, vistas Panel/Cuadrícula/Calendario), campos `startDateTime/dueDateTime/assignments` (iniciales/foto `J`, `IA`, MV).
- Vista: lista cronológica `hoy → 7 días` (`candidato/cargo/hora/link Teams/carpeta/asignado`) + sección `Por agendar` (sin fecha, alerta SLA si >2 días estancado).
- Acciones vía Go (nunca directo frontend): `Agendar` crea task + due date, `Marcar realizada` mueve bucket. Realtime refleja cambio. Graph 429 → backoff + reintento.
- Alcance inicial: solo lectura espejo (rápido); editable crear/re-asignar como evolución.

## Diagrama

Forms → Go → Supabase(SOLICITADO) → SP(carpeta/CV/clon) → Supabase(LISTO) → Teams(VTT+Word) → Go+LLM(JSON) → SP(PATCH Excel) → Supabase(PENDIENTE) → React(aprobar) → Exchange(mail) + Planner(close) → Supabase(COMPLETADO).

Gana porque respeta M365 + ética HITL + maneja errores sin colapsar. Bloqueantes en `../archivo/CONTEXTO.md §5`.
