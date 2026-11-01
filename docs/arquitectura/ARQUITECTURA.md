# ARQUITECTURA — AquaChile Psicolaboral (doble vía: MVP académico + híbrida M365)

> Versión 1.1. Fuente PPT VcM Duoc (7 slides, sept 2026) volcada aquí; el .pptx fue eliminado.
> Restricción PPT slide 4: MVP con 3 capas, tecnologías accesibles y servicios gratuitos, sin licencias corporativas.
> Estrategia doble vía: Vía 1 = nota segura (100% rúbrica) · Vía 2 = extensión premium (requiere sandbox E5, fuera de rúbrica).
> Decisiones Vía 2: SharePoint biblioteca (no OneDrive personal), ver vía SharePoint (embedLink + Ver en Drive), borrado solo a papelera, sync por delta poll 2–5 min (webhooks como evolución).
>
> **Nota 2026-10-26:** este documento conserva el contexto del MVP académico y de la Vía 2. Para la etapa de **producto real** (Postgres + Microsoft Graph + worker de sync, SSO con Entra ID, Teams/SharePoint/Planner/Exchange y plan de costos), ver [`docs/producto-m365/PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md) y [`docs/producto-m365/ACCESO_M365_AQUACHILE.md`](../producto-m365/ACCESO_M365_AQUACHILE.md).
>
> **Actualización 2026-11-01:** la implementación vigente es **Express + TypeScript + PostgreSQL/Supabase + k3s**. Las referencias a la API Go se conservan como decisión histórica. El estado real, los sprints y la evidencia están en [`docs/entregas/SPRINTS.md`](../entregas/SPRINTS.md), [`docs/entregas/REGISTRO_APORTES.md`](../entregas/REGISTRO_APORTES.md) y [`CHANGELOG.md`](../../CHANGELOG.md).

## 1. Business case

Cuello administrativo en Reclutamiento y Selección: la psicóloga pierde foco clínico en copiar/pegar, crear carpetas y buscar plantillas. Propuesta: arquitectura híbrida que automatiza aprovisionamiento al 100%, erradica copy-paste con inyección IA a celdas y centraliza gobernanza con Human-in-the-Loop.

## 2. Fases

### Vía 1 — MVP académico (exigible Duoc, sin licencias)

Alcance PPT slide 6, 3 capas gratuitas (React + Express + Supabase free):
1. **Solicitar evaluación:** form web (nombre, familia, cargo, CV descriptor) → `solicitudes_evaluacion Creada`.
2. **BD editable:** registro centralizado actualizable (candidatos/solicitudes, sin blobs).
3. **Listado y búsqueda:** filtros por criterios (familia/estado/texto).
4. **Detalle y estado:** `Creada → Agendada → Realizada → Informe` (mapeo a `estados_flujo`, ver §3); registra fecha y actualiza estado al avanzar.
5. **Dashboard:** indicadores generales (conteos, timing por familia).
Sin Graph/Teams/Copilot/Entra: todo simulado o manual en esta vía. Es lo que se presenta a rúbrica.

### Capa de ejecución vigente (decisión ARQ-02, implementación Express)

Decisión ARQ-02 aplicada al código actual:

```
Navegador → Cloudflare Tunnel → Traefik (k3s)
                                  ├── /     → Frontend React (nginx)
                                  └── /api  → API Express → PostgreSQL (Supabase)
                                                   └── Asistente Salmi (ClusterIP) → OpenRouter
```

- **Límite cliente/servidor:** el frontend no consulta Supabase ni escribe estado. Pide los datos a la API Express y la API resuelve el alcance por rol (REQ-FE-01, REQ-SEC-01).
- **Identidad:** login demo por correo contra la tabla `usuarios`; el frontend envía `x-usuario-id` y el backend resuelve el rol. **No hay contraseña, proveedor de identidad, expiración ni refresh todavía** (DEV-01).
- **Identificadores:** UUID de punta a punta, sin hash ni conversión a número (REQ-FE-02).
- **Datos sensibles:** la PII no se expone en logs; Salmi recibe solo `solicitudId` y sanitiza el perfil. El hashing de correo/IP es un requisito propuesto, no implementado en el esquema vigente.
- **Operaciones críticas:** validación Zod, rate limit en login y endpoints públicos, honeypot en postulación, permisos por rol y errores visibles viven en el servidor.
- **Límite con el rol de datos:** el esquema y las migraciones están en `supabase/`. RLS está habilitado en todas las tablas, pero **sin políticas**: la Data API queda denegada por defecto y el backend usa conexión Postgres privilegiada. Las políticas por usuario/asignación son DB-03.
- **Despliegue:** k3s en Oracle Cloud, imágenes arm64 en GHCR, Cloudflare Tunnel y Traefik. El asistente es un pod interno sin Ingress.
- **Pendiente:** Storage privado y retención (ARQ-05/DB-05), RLS por usuario (DB-03), transacciones/idempotencia (DB-04), auditoría (DB-06), Planner/M365, auth real (DEV-01), E2E y aceptación (DEV-08/ARQ-06).

### Vía 2 — Híbrida M365 (extensión premium, fuera de rúbrica)

- **F1 Ingesta Zero-Touch:** Forms → `POST /webhooks/forms` (idempotente responseId) → consulta matriz Supabase → Graph: carpeta `/Evaluaciones/[Mes]/[Nombre_Candidato]`, guarda CV, clona Excel+Word por familia → `Evaluacion_Recibida`. <3s.
- **F2 Entrevista viva:** Teams nativo + transcripción, Copilot Studio lateral sugiere STAR anti-sesgo desde CV/descriptor. Sin capturadoras externas. Fallback web si dev cae.
- **F3 Extracción/inyección:** cierre transcripción + Word → LLM `temp 0.2 json_schema` `{sintesis,fortalezas,brechas,ajuste_cargo}` con citas; sin evidencia → `Evidencia insuficiente`, no inventa → Go `PATCH range values` por `cell_mapping`. Solo values.
- **F4 Auditoría/despacho:** React ve `Informe Pre-llenado`, abre por link seguro, ajusta y `Aprobar y Enviar` (solo psicólogo) → DB + Planner a `Informe_Enviado` + mail analista.

### Mapeo estados PPT ↔ sistema

| PPT slide 6 | `estados_flujo` / Planner |
|---|---|
| Creada | Evaluacion_Recibida |
| Agendada | Entrevista_Agendada |
| Realizada | Entrevista_Realizada |
| Informe | Informe_Enviado |

### Roles y permisos (PPT slide 5)

- **Analista de Reclutamiento:** registra candidatos, genera solicitudes, asigna cargo. Ve solo sus solicitudes (RLS por `analista_solicitante`).
- **Profesional Evaluador (psicólogo):** consulta asignadas, revisa antecedentes, registra evaluación, actualiza estado, único que `Aprueba y Envía`.
- **Jefatura:** solo lectura + métricas. Frontend nunca escribe estado directo; todo vía backend + `eventos.actor`.

## 3. Modelo vigente (PostgreSQL/Supabase)

El esquema real está versionado en [`supabase/migrations/`](../../supabase/migrations). Tablas actuales:

- `usuarios(id UUID PK, nombre, correo UNIQUE, rol CHECK admin/analista/evaluador/jefatura, creado_en)`.
- `candidatos(id UUID PK, nombre, correo UNIQUE, telefono, cargo, familia, creado_en, actualizado_en)`.
- `solicitudes(id UUID PK, candidato_id FK, cargo, familia, fecha_solicitud, estado CHECK Pendiente/En proceso/Finalizada, responsable_id FK, observaciones, creado_en, actualizado_en)`.
- `evaluaciones(id UUID PK, solicitud_id FK UNIQUE, fecha_evaluacion, resultado CHECK, observaciones, estado CHECK Borrador/Completada, creado_en, actualizado_en)`.
- `postulaciones(id UUID PK, nombre, correo, telefono, cargo, familia, mensaje, cv_url, estado CHECK Pendiente/Aceptada/Rechazada, consentimiento_en, creado_en, actualizado_en)`.

Reglas vigentes:
- Trigger `evaluaciones_finalizan_solicitud`: al completar la evaluación, la solicitud pasa a `Finalizada`.
- RLS habilitado en las cinco tablas, **sin políticas**; el backend usa conexión Postgres privilegiada.
- `cv_url` es un enlace opcional: **no hay Storage, carga de archivos, retención ni tabla `documentos`** (ARQ-05/DB-05).
- No existen tablas de eventos/auditoría ni notificaciones (DB-06/DEV-07).

> El modelo con `solicitudes_evaluacion`, `familias_cargo_plantillas`, `estados_flujo` y `eventos` corresponde a la **Vía 2 M365** y a los documentos históricos; no es el esquema desplegado.

## 4. Graph Drive (biblioteca SharePoint Reclutamiento)

| Op | Endpoint | Notas |
|---|---|---|
| Listar/ver | `GET /drives/{driveId}/root:/{path}:/children?$top=200` · `GET /items/{id}` (`webUrl`,`embedLink`,`size`,`deleted`) · `GET /search(q='')` | Paginación skiploken; web: preview embedLink + botón Ver en SharePoint |
| Subir ≤4MB | `PUT /items/{parent}:/{file}:/content` + `conflictBehavior: fail/rename` | CV simple |
| Subir >4MB | `POST /items/{parent}:/{file}:/createUploadSession` + PUT trozos | CV pesados, reintento por trozo |
| Clonar | `POST /items/{template}/copy` (202 + poll Location 30x2s) | Plantillas por familia |
| Leer | `GET /items/{id}/content` (VTT/Word) · limpiar timestamps | VTT<50 → TRANSCRIPCION_INCOMPLETA |
| Excel | `PATCH /items/{id}/workbook/worksheets('Informe')/range(address='B14:D14') {"values":[[t]]}` | Solo values; rango inexistente → CELL_MAPPING_INVALID |
| Word | re-subida versionada (`PUT content`) | Sin edición por celdas |
| Mover/renombrar | `PATCH /items/{id} {name, parentReference}` | `Apellido_Nombre - Cargo` |
| Quitar | `DELETE /items/{id}` → reciclaje SP 93 días | Confirm + eventos.actor; jamás borrado duro |
| Links | `POST /items/{id}/createLink {type:view/edit, scope}` | Compartir con analista |
| Versiones | `GET /items/{id}/versions` · `POST /versions/{v}/restore` | Si IA pisa mal |
| Sync | `GET /root/delta?token=` poll 2–5 min desde Go | Evolución: subscriptions webhook |
| Planner | `GET /planner/tasks,buckets` · `POST/PATCH tasks` (due, bucket, percentComplete:100) | Espejo 4 columnas |
| Mail | `POST /users/seleccion@/sendMail` (+upload session si >3MB) | Idempotente por solicitud |
| Teams | `GET /onlineMeetings/{id}/transcripts` + contenido | Además del .vtt en carpeta |

Auth Entra Client Credentials (`Files.ReadWrite.All Sites.ReadWrite.All Mail.Send`, consent admin), token cacheado, 429/503 con Retry-After + backoff 3, rate limit /webhooks, secretos en vaults, RLS futuro por analista/rol.

### Confidencialidad (requisito MV 16:45)

Solo el equipo de reclutamiento y selección accede. RLS Supabase por `analista_solicitante` + rol (`analista` ve las suyas, `evaluador` sus asignadas, `jefatura` lectura+métricas), links SP con `scope` restringido, nada público, sin PII en repo/demo (datos anonimizados).

### Mapping Forms → Excel (19 columnas)

| Forms (12) | Excel |
|---|---|
| (generado) | ID, mes |
| Origen | EV IN-EX, origen del candidato |
| Reclutador | reclutador |
| Nombre candidato/a | nombre del candidato |
| Familia (14) | familia del cargo |
| Nombre del cargo | nombre del cargo |
| Ubicación | ubicación (oficina central, planta Magallanes, planta Calbuco) |
| Unidad (derivado) | unidad (corporativo, industrial, otros producción) |
| Requiere referencias | requiere referencia |
| CECO | CECO |
| CV / descriptor | (adjuntos, no columnas de texto) |
| Aspectos a indagar | (insumo pauta/STAR, no columna) |
| Referido solo externos | (flag interno) |
| (sistema) | fecha entrevista, fecha envío informe |
| (evaluador) | categoría del evaluado |

### Métricas web (réplica PowerBI, 755 evaluados)

1. Donut categoría: Recomendado 508 (67%), Con observaciones 133 (18%), No recomendado 114 (15%).
2. Barras por familia int/ext (externa azul oscuro, interna naranja); top >100: Técnico B C, Operario Calificado AM, Profesional B C.
3. Tabla por reclutador: Javiera Zabaleta 123, Camila Muñoz 108, Belén del Río 107, Cristóbal Bunster 105 (total 755).
4. Mensual mar–ago 2026 apilado int/ext; peak junio ~200, mínimo agosto.
5. Gauge timing promedio **2 días** solicitud→envío (escala 0–4). `GET /metricas` expone los 5.

## 5. Resiliencia (UI)

| Falla | Sistema | Web |
|---|---|---|
| CV imagen/protegido | Crea entorno, omite parsing | Alerta amarilla “CV Ilegible”, revisión manual |
| Familia no existe | Plantilla genérica, no colapsa | Etiqueta naranja “Familia no detectada”, pide mapeo |
| Transcripción vacía | No inventa, no inyecta | Etiqueta roja “Falta evidencia”, completa desde Word |
| GRAPH_429/5xx | Backoff 3, eventos | Reintentar |
| CELL_MAPPING/LLM_SCHEMA | ERROR tipificado | Banner + admin plantillas |

## 6. Pitch (3 pilares)

1. **Ciberseguridad:** Teams/Graph nativo, PII vive y muere en el tenant, sin capturadoras.
2. **Ingeniería, no magia:** inyección programática a celdas, formato oficial intacto.
3. **Humano al mando:** IA escribana veloz; psicóloga audita y solo ella aprueba/envía.
