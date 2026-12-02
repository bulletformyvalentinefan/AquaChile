# Producto M365 — Arquitectura, integraciones y plan de puesta en marcha

> **Estado:** Vigente (diseño) · Fases 1–3 implementadas en Express (2026-11-20).
> **Fecha:** 2026-10-26 (actualizado 2026-11-20).
> **Audiencia:** líder técnico, TI/Seguridad, Recursos Humanos y Legal de AquaChile.
> **Relación con otros documentos:** esta es la arquitectura de la integración Microsoft 365. La arquitectura general y el estado vigente están en [`docs/arquitectura/ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md) y [`docs/ESTADO.md`](../ESTADO.md). Las restricciones verificadas de Graph/Supabase están en [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md) y el pipeline de IA para el informe en [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md).
> **Implementación:** la API y el worker reales son Node/Express, no Go. Las referencias a Go describen el diseño original; el estado implementado está en §22.
> **Regla:** este documento no contiene credenciales, IDs de tenant, correos reales ni datos personales.

## 0. Resumen ejecutivo

AquaChile ya trabaja en Microsoft 365: SharePoint, Planner, Teams y Exchange. El producto no debe reemplazar esas herramientas; debe **orquestarlas** y agregar la capa que hoy no existe: trazabilidad, automatización, auditoría y aprobación humana.

La arquitectura propuesta es:

- **Postgres** como sistema de registro del negocio, los roles y la auditoría.
- **Microsoft Graph** como capa de integración con Planner, SharePoint, Teams y Exchange.
- **API Express/Node** para autenticación, reglas de negocio y lectura/escritura (el diseño original proponía Go).
- **Worker Node in-process** para sincronización, reintentos y tareas de larga duración.
- **Entra ID** como identidad de los usuarios.
- **SharePoint** como repositorio de archivos.
- **Planner** como espejo de los estados, no como base de datos.
- **Teams** como punto de entrada y fuente de transcripciones.
- **Supabase** como Postgres administrado (no como dueño de los archivos).

La idea central: el usuario sigue trabajando en Microsoft 365; la app hace el trabajo pesado, mantiene la trazabilidad y devuelve enlaces y notificaciones.

## 1. Contexto y cambio de alcance

El MVP académico original era principalmente de **lectura**. Desde 2026-11-19 la app ya lee y escribe Planner, SharePoint, Teams y Exchange; la comparación siguiente describe el MVP original y no el estado actual.

- El frontend consume la API Express en modo `api`.
- Las escrituras de negocio están habilitadas.
- Los documentos viven en SharePoint; el backend orquesta Graph y Postgres guarda metadatos.

La etapa de producto real cambia el alcance:

| Tema | MVP académico | Producto real |
|---|---|---|
| Datos | Supabase + fixtures | Postgres real + SharePoint + Graph |
| Identidad | Supabase Auth | Entra ID SSO |
| Archivos | Pendientes | SharePoint |
| Estados | Tablero local | Planner espejo + Postgres |
| Reuniones | Simuladas | Teams + transcripciones |
| Correo | Simulado | Exchange / `Mail.Send` |
| Sync | No existe | Worker + outbox + reintentos |
| Auditoría | Local | Postgres + eventos inmutables |

El producto real tampoco es “migrar todo a Planner” ni “migrar todo a SharePoint”. Es una capa de orquestación entre sistemas que AquaChile ya usa.

## 2. Principios de arquitectura

1. **Postgres es la fuente de verdad** de solicitudes, evaluaciones, usuarios, roles, auditoría y estado de sincronización.
2. **SharePoint es la fuente de verdad de los archivos** (CV, Word, Excel, transcripciones).
3. **Planner es una proyección de estados**, no la base de datos del negocio.
4. **Graph se llama desde la API y el worker**, nunca desde el navegador.
5. **La sincronización es asíncrona**, con outbox, idempotencia y reintentos.
6. **Mínimo privilegio** en Graph: `Sites.Selected`, permisos acotados y consentimiento de administrador.
7. **Nada hardcodeado**: tenant, sitio, biblioteca, plan y buzón se configuran por workspace.
8. **Humano al mando**: la IA propone, la persona aprueba.
9. **Todo es observable y auditable**: request-id, sync-log, errores tipificados.
10. **Portabilidad**: contenedores, configuración por entorno y sin estado local.

## 3. Arquitectura objetivo

```
Usuario
  │
  ▼
Entra ID (SSO con cuenta Microsoft)
  │
  ▼
Frontend React  ──►  API Express (stateless)
                        │
          ┌─────────────┼──────────────────┐
          ▼             ▼                  ▼
      Postgres       Microsoft Graph     Worker Node
   (negocio,        ├─ Planner           ├─ polling Planner
    auditoría,      ├─ SharePoint        ├─ delta SharePoint
    outbox,         ├─ Outlook           ├─ notificaciones Teams
    sync state)     ├─ Teams             ├─ reintentos
                    └─ LLM (opcional)    └─ outbox
```

### Componentes

| Componente | Responsabilidad |
|---|---|
| Frontend React | Sesión, bandeja, planner espejo, detalle, archivos, administración de conexiones |
| Entra ID | Identidad SSO; el rol se resuelve en Postgres |
| API Express | Autenticación, autorización, reglas de negocio, lectura/escritura de Postgres |
| Worker Node | Outbox, Graph, polling, delta, reintentos, correos, notificaciones |
| Postgres / Supabase | Fuente de verdad, auditoría, outbox, estado de sync |
| Microsoft Graph | API de Planner, SharePoint, Teams y Exchange |
| SharePoint | Archivos y carpetas por candidato |
| Planner | Espejo de los 4 estados |
| LLM (opcional) | Extracción desde transcripción/notas con JSON schema y citas — pipeline detallado en [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md) |
| Observabilidad | Logs, métricas, alertas, panel de sync |

### Por qué API y worker separados

- Graph puede tardar, dar `429` o quedar temporalmente caído.
- El usuario no debe esperar a que se cree una carpeta o se copie una plantilla.
- El worker puede reintentar sin bloquear el request HTTP.
- Se puede escalar o reiniciar el worker sin afectar la API.
- Los errores de integración se ven en un panel, no en un `toast` genérico.

No se necesita Kafka, Redis ni microservicios para el volumen esperado. Postgres + `FOR UPDATE SKIP LOCKED` es suficiente para la cola de sincronización.

## 4. Quién manda en cada dato

| Dato | Fuente de verdad | Copia / proyección |
|---|---|---|
| Solicitud de evaluación | Postgres | Planner (tarea) |
| Evaluación, notas, competencias, síntesis | Postgres | Word/Excel en SharePoint |
| Estado del flujo | Postgres | Planner (bucket) |
| Archivos CV, descriptor, Word, Excel | SharePoint | Metadatos en Postgres |
| Transcripción de Teams | Teams / SharePoint | Metadatos y enlace en Postgres |
| Roles y permisos de la app | Postgres | — |
| Permisos de archivos | SharePoint / Entra | — |
| Auditoría | Postgres | — |
| Notificaciones | Postgres | Outlook / Teams |
| Configuración de integración | Postgres | — |

Regla de conflicto propuesta:

- **Contenido y auditoría:** manda Postgres.
- **Archivos:** manda SharePoint.
- **Estado:** manda Postgres; si alguien mueve la tarjeta en Planner, el worker lo lee y lo registra como transición auditada.
- **Nunca** se hace una escritura silenciosa que pise un cambio humano sin dejar evento.

## 5. Identidad y acceso

### Entra ID como identidad principal

- Los usuarios entran con su cuenta Microsoft.
- La app valida el token de Entra ID.
- El rol se resuelve en `usuarios`, no en el token ni en `user_metadata`.
- Se agregan `entra_oid` y `entra_tid` a `usuarios`.
- Supabase Auth puede mantenerse como fallback para usuarios que no sean de Microsoft, pero no es la identidad principal.

### Acceso delegado vs acceso de aplicación

| Modelo | Cómo funciona | Cuándo usarlo |
|---|---|---|
| Delegado | La app actúa como el usuario; el usuario autoriza | Acciones del usuario, Planner cuando seguridad no acepta permisos globales |
| Aplicación | La app actúa como ella misma; el administrador autoriza | Worker, SharePoint, correo, sincronización en segundo plano |

Recomendación:

- **SSO con Entra ID** para todos.
- **App-only acotado** para SharePoint y correo.
- **Planner:** app-only `Tasks.ReadWrite.All` solo si Seguridad lo aprueba; si no, delegado `Tasks.ReadWrite` + Power Automate o polling con sesión de usuario.
- **Nunca** pedir contraseñas de usuarios.

### Registro de aplicación

- Para el piloto: **app single-tenant en el tenant de AquaChile**.
- Si el producto se vende a más empresas: evaluar multi-tenant.
- El registro debe ser propiedad de AquaChile; el proveedor solo lo opera.
- Secreto o certificado en un vault, con rotación.
- Consentimiento de administrador para permisos de aplicación.
- Revisar Conditional Access y PIM: pueden bloquear la app o exigir exclusiones.

## 6. Microsoft Graph

### Capacidades que debe tener el cliente Graph

- Token cacheado (client credentials o delegado).
- Reintentos con `Retry-After` para `429` y `503`.
- Backoff exponencial con límite.
- Upload sessions para archivos > 10 MB o conexiones inestables.
- `ETag` / `If-Match` en Planner.
- Paginación (`@odata.nextLink`) y delta (`@odata.deltaLink`).
- Logs con `request-id` de Graph.
- Errores tipificados: `GRAPH_429`, `GRAPH_5XX`, `GRAPH_403`, `ITEM_NOT_FOUND`, `CELL_MAPPING_INVALID`.
- Métricas de latencia y tasa de error.

### Permisos propuestos

Validar los nombres exactos en la referencia de permisos de Microsoft Graph al momento de implementar.

| Recurso | Permiso | Tipo | Nota |
|---|---|---|---|
| SSO | `openid`, `profile`, `email`, `offline_access` | Delegado | Sesión del usuario |
| SharePoint | `Sites.Selected` | Aplicación | Objetivo de mínimo privilegio; validar por endpoint |
| SharePoint (si `Sites.Selected` no cubre) | `Files.ReadWrite.All` o `Sites.ReadWrite.All` | Aplicación | Solo con justificación; son más amplios |
| Planner | `Tasks.ReadWrite.All` | Aplicación | Es de todo el tenant; requiere aprobación de Seguridad |
| Planner alternativo | `Tasks.ReadWrite` | Delegado | Solo planes del usuario |
| Excel | `Files.ReadWrite` | Delegado | **Obligatorio para escribir rangos**; app-only no soportado |
| Correo | `Mail.Send` | Aplicación | Restringir con *application access policy* al buzón |
| Teams | `OnlineMeetings.Read.All` | Aplicación | Leer reuniones |
| Teams | `OnlineMeetingTranscript.Read.All` | Aplicación | Leer transcripciones; requiere application access policy |
| Teams | `OnlineMeetingArtifact.Read.All` | Aplicación | Leer reportes de asistencia; requiere application access policy |
| Teams | `CallRecords.Read.All` | Aplicación | Opcional para auditoría global de llamadas |
| Teams | `Calendars.ReadWrite` | Aplicación | Crear el evento de calendario con reunión online |
| Usuarios | `User.Read.All` | Aplicación | Resolver personas por correo |
| Grupo M365 | `GroupMember.ReadWrite.All` | Aplicación | Sincronizar el equipo con el grupo que da acceso al sitio |

> **Restricción crítica — Excel:** `PATCH /drives/{drive-id}/items/{item-id}/workbook/worksheets/{sheet}/range(...)` **no soporta permisos de aplicación**. Solo acepta `Files.ReadWrite` delegado. Por lo tanto, el worker app-only no puede escribir Excel directamente. Opciones: OBO delegado, edición server-side del `.xlsx`, o Power Automate/Office Scripts. Ver [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md) §4.5.

> **Restricción SharePoint:** la documentación por endpoint de crear carpeta, subir y copiar lista `Files.ReadWrite.All` o `Sites.ReadWrite.All`; no siempre lista `Sites.Selected`. Validar `Sites.Selected` en sandbox antes de asumirlo.

**No pedir:** `Sites.FullControl.All`, `Mail.ReadWrite`, `Directory.ReadWrite.All` salvo justificación excepcional. `Sites.ReadWrite.All` y `Files.ReadWrite.All` solo si `Sites.Selected` no cubre una operación validada.

## 7. Planner

### Básico vs Premium

- La API de Graph de Planner está pensada para **planes básicos**.
- La documentación de Microsoft indica que los planes y tareas **Premium no están disponibles** en la API de Graph.
- Antes de implementar hay que verificar qué licencia/plan tiene AquaChile.
- Si es Premium, el producto no debe romperse: se usa un adaptador `planner_mode`:
  - `basic_graph`: integración directa.
  - `premium_power_automate`: Power Automate o Dataverse como puente.
  - `disabled`: Planner queda fuera y el tablero vive en la app.

### Sincronización

- Graph **no ofrece change notifications de Planner** en la lista de recursos soportados.
- **No hay delta de `plannerTask` en v1.0.**
- `plannerUser: delta` existe solo en **beta** y solo **delegado** (`Tasks.Read`); no sirve para app-only.
- `plannerBucket: delta` existe solo en **beta**; aplicación `Tasks.Read.All` o delegado `Tasks.Read`.
- Para app-only, el worker debe hacer **polling** de tareas/buckets cada 1–5 minutos.
- Alternativa opcional: Power Automate con trigger de Planner que llama a un webhook de la API.
- Cada tarea de Planner tiene `@odata.etag`; hay que guardarlo.
- Los `PATCH` y `DELETE` requieren `If-Match`.
- Manejar `409` y `412`: releer, resolver y reintentar.
- Guardar `planner_task_id`, `planner_etag`, `planner_bucket_id`, `last_synced_at`.
- Respetar límites de Planner: 3.000 tareas activas y 9.000 tareas por plan, 200 buckets, 20 asignados y 20 checklist por tarea. Diseñar archivado/limpieza.

### Mapeo de estados

| Postgres / app | Planner |
|---|---|
| Evaluación Recibida | Bucket “Evaluación Recibida” |
| Entrevista Agendada | Bucket “Entrevista Agendada” |
| Entrevista Realizada | Bucket “Entrevista Realizada” |
| Informe Enviado | Bucket “Informe enviado” + `percentComplete: 100` |

### Contenido

Planner no es un repositorio de informes. Guardar en Planner solo:

- título de la tarea;
- bucket/estado;
- fechas;
- asignados;
- enlace a la app y a SharePoint.

El informe completo, las notas y la evidencia viven en Postgres/SharePoint.

## 8. SharePoint

### Configuración

- Un sitio dedicado: por ejemplo, “Reclutamiento”.
- Una biblioteca dedicada: “Evaluaciones”.
- `Sites.Selected` como permiso de aplicación, con autorización a nivel de sitio.
- **Validar `Sites.Selected` en cada operación**: crear carpeta, subir, copiar, leer y delta. La documentación por endpoint lista `Files.ReadWrite.All`/`Sites.ReadWrite.All`; si `Sites.Selected` no cubre una operación, decidir entre delegado o permiso más amplio con justificación.
- Estructura de carpetas propuesta: `Reclutamiento/[analista]/[año-mes]/[Apellido_Nombre - Cargo]/`.
- IDs relevantes: `site_id`, `drive_id`, `folder_item_id`, `web_url`.

### Operaciones

- Crear carpeta.
- Subir CV y descriptor.
- Copiar plantillas Word/Excel por familia.
- Leer contenido de Word/VTT.
- Actualizar celdas de Excel por `cell_mapping`.
- Mover/renombrar.
- Crear enlaces de vista/edición.
- Listar versiones.
- Eliminar a papelera, nunca borrado duro.

### Subida, copia y Excel

- **Subida simple:** `PUT /drives/{drive-id}/items/{parent-id}:/{filename}:/content`, hasta 250 MB.
- **Upload session:** para archivos >10 MiB o conexiones inestables; fragmentos <60 MiB y múltiplos de 320 KiB; respetar `expirationDateTime`; `507` si no hay cuota.
- **Copia de plantillas:** `POST /drives/{drive-id}/items/{item-id}/copy` responde `202 Accepted` + `Location`; hay que monitorear. Límite de 30.000 items; no se retienen metadatos ni permisos; cross-geo app-only no soportado.
- **Excel:** `PATCH .../workbook/worksheets/{sheet}/range(...)` **solo funciona con delegado `Files.ReadWrite`**. No hay app-only. Solo `.xlsx` (no `.xls`); sesiones persistentes expiran ~5 min de inactividad; rangos grandes se dividen; no se pueden escribir rangos ilimitados (`A:A`).
- **Delta:** `GET /drives/{drive-id}/root/delta`; guardar `@odata.deltaLink`; `410 Gone` obliga a resync; trackear por `id`, no por path.

### Espacio y retención

Estimación por evaluación:

| Documento | Tamaño aproximado |
|---|---|
| CV | 1–5 MB |
| Descriptor | 1–5 MB |
| Word | 100 KB |
| Excel | 100 KB |
| Transcripción | 50–200 KB |
| **Total** | **~3–10 MB** |

Con 755 evaluaciones: **~2–8 GB**. SharePoint empresarial normalmente tiene 1 TB o más, pero hay que revisar la cuota real del tenant.

Recomendaciones:

- No copiar grabaciones de Teams; solo enlazarlas.
- No duplicar la transcripción si ya vive en Teams/OneDrive; decidir entre enlace o copia auditada.
- Definir retención y limpieza de versiones.
- Alertas de cuota.
- No guardar PII en nombres de archivo más allá de lo necesario.

### Permisos

- La app crea archivos con su identidad de servicio; revisar cómo aparecen `createdBy`/`lastModifiedBy`.
- Si se usa una cuenta de servicio, documentarla y rotar sus credenciales.
- Los archivos heredan permisos de la biblioteca; no crear enlaces públicos.
- La app no debe ser dueña de los permisos de SharePoint: esos siguen en Microsoft 365.

## 9. Teams y reuniones

Teams es el diferenciador más importante: permite unir **reunión → tarea de Planner → carpeta de SharePoint → informe**.

### Flujo propuesto

1. La app crea la solicitud y la tarea de Planner.
2. La app crea un **evento de calendario** con `isOnlineMeeting: true` y `onlineMeetingProvider: teamsForBusiness` (no una reunión suelta sin evento), o vincula una existente.
3. Al terminar la reunión, Teams genera la transcripción (si la política está activa).
4. El worker descubre la transcripción con `callTranscript: delta` o consulta por reunión.
5. Descarga el VTT, lo limpia y lo enlaza/guarda en SharePoint.
6. Lo usa para prellenar el informe con LLM (pipeline VTT → JSON → Excel en [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md)).
7. Todo queda vinculado y visible en la app.

### Asistente pre-entrevista (no audio en vivo)

- **Decisión:** no se analiza audio en tiempo real. No hay bot, captura de micrófono ni streaming.
- Antes/al inicio de la entrevista, la API carga CV + descriptor + pauta y hace una **llamada síncrona corta** al LLM.
- El LLM devuelve 5 brechas y 5 preguntas de profundización; la UI las muestra en un panel lateral.
- El evaluador toma notas en la app o en el Word enlazado.
- El análisis de la conversación es **post-reunión**, sobre el VTT de Teams (ver [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md) §9.1).
- No prometer "análisis en vivo" en la demo: en vivo solo se muestran preguntas sugeridas.

### Modelo de datos `reuniones`

| Campo | Uso |
|---|---|
| `id` | UUID interno |
| `solicitud_id` | Relación con la evaluación |
| `planner_task_id` | Tarea espejo |
| `teams_meeting_id` | ID de la reunión en Graph |
| `join_web_url` | Enlace para abrir en Teams |
| `organizer_id` | Organizador |
| `started_at`, `ended_at` | Fechas |
| `transcript_id` | ID de transcripción |
| `transcript_status` | `pendiente`, `disponible`, `error` |
| `transcript_web_url` | Enlace a Teams/SharePoint |
| `sharepoint_item_id` | Documento en SharePoint |
| `created_at` | Auditoría |

### Permisos y políticas

- `OnlineMeetings.Read.All` para leer la reunión.
- `OnlineMeetingTranscript.Read.All` para leer la transcripción y usar `callTranscript: delta`.
- `Calendars.ReadWrite` para crear el evento con reunión online.
- Consentimiento de administrador.
- ***Application access policy* obligatoria** para limitar el acceso a reuniones y transcripciones de los organizadores de reclutamiento. Sin ella, app-only devuelve `403 No application access policy found for this app`.
- Política de transcripción de Teams activa.
- Graph API access to transcripts habilitado por el tenant.
- Speaker attribution habilitado si se necesitan nombres; si está deshabilitado, usar el formato sin speaker.
- Retención de transcripciones definida por AquaChile.
- La reunión debe estar asociada a un evento de calendario; `create onlineMeeting` sin evento no sirve para transcripciones.

### Formatos y errores de transcripción

- `text/vtt`: incluye timestamps y `<v Speaker>`; es el formato por defecto.
- `application/vnd.microsoft.graph.transcript+text`: sin speaker; usar si el tenant deshabilita speaker attribution.
- `403 GraphAccessToTranscriptsDisabled`: el tenant deshabilitó el acceso de Graph a transcripciones; no hay workaround.
- `403 SpeakerAttributionNotAllowed`: reintentar con el formato sin speaker.
- El `.docx` de transcripción está deprecado desde 2023.
- `callTranscript: delta` permite descubrir transcripciones nuevas por organizador; es solo de aplicación y requiere application access policy.

### Vinculación

- Si la app crea la reunión, guarda el `onlineMeetingId` y la relación es automática.
- Si los usuarios crean la reunión manualmente en Teams, no hay relación automática: ofrecer “Vincular reunión” por organizador, fecha y asunto.
- No intentar adivinar por similitud de nombres sin confirmación humana.

### Legal y consentimiento

- Avisar a los participantes que la reunión se transcribe.
- Definir base legal y política interna.
- Las transcripciones pueden contener datos sensibles.
- Restringir acceso a reclutamiento.
- Definir retención y borrado.
- No usar transcripciones reales en desarrollo.

## 10. Exchange

No hay que montar un Exchange nuevo. Si AquaChile tiene Microsoft 365, ya tiene Exchange Online.

- Usar un buzón compartido: `seleccion@...` o `reclutamiento@...`.
- `Mail.Send` como permiso de aplicación.
- *Application access policy* para limitar el permiso a ese buzón.
- Verificar licenciamiento del buzón compartido con TI.
- En desarrollo, usar el buzón del tenant de pruebas.
- No usar cuentas personales ni SMTP casero.
- Si no hay buzón disponible, la app puede funcionar con notificaciones de Teams y enlaces; el correo queda como fase posterior.

## 11. Power Automate

Recomendación: **no hacerlo dependencia de la v1**.

Cuándo sí:

- Planner es Premium y Graph no lo ve.
- Se necesitan eventos de Planner casi en tiempo real.
- Usuarios de negocio quieren editar flujos sin tocar código.
- Se quieren aprobaciones o recordatorios sin desarrollar.

Cuándo no:

- Para reemplazar el worker.
- Para lógica de negocio crítica.
- Para escribir en Postgres.
- Para sincronizar todo.

Si se usa:

- El flujo llama a un webhook de la API.
- La API valida un secreto y la idempotencia.
- Se registra el evento y se responde rápido.
- Power Automate no debe ser la única fuente de verdad.

## 12. Postgres y Supabase

Supabase se puede mantener como **Postgres administrado**.

- Para producción, plan Pro o superior: Free tiene 500 MB y se pausa tras 1 semana de inactividad.
- Pro desde USD 25/mes; 8 GB de disco; backups diarios por 7 días.
- PITR es add-on de ~USD 100/mes por 7 días; evaluar si el negocio lo requiere.
- Backups automáticos y prueba de restauración.
- RLS como defensa en profundidad; la API Go entra con rol privilegiado y además valida permisos.
- Connection pooler para el backend.
- Región: revisar requisitos legales. `sa-east-1` está en São Paulo; si Legal exige Chile, evaluar otra región o un Postgres en Chile.
- Supabase Auth puede mantenerse o reemplazarse por Entra ID.
- Supabase Storage no es necesario si los archivos van a SharePoint; puede usarse solo para temporales.
- Monitoreo de conexiones, tamaño y consultas lentas.

## 13. Worker y sincronización

### Jobs del worker

- Procesar `sync_outbox`.
- Crear carpetas y subir archivos a SharePoint.
- Copiar plantillas.
- Crear/actualizar tareas de Planner.
- Hacer polling de Planner.
- Hacer delta de SharePoint.
- Procesar notificaciones de transcripciones de Teams.
- Enviar correos.
- Reintentar errores.
- Reconciliar datos.

> **Límite del worker con Excel:** la API de Excel no acepta app-only para `PATCH` de rangos. El worker puede crear carpetas, subir archivos y copiar plantillas con app-only, pero para escribir el informe debe:
> 1. usar OBO delegado en una acción del evaluador; o
> 2. editar el `.xlsx` en servidor (Open XML/excelize) y re-subirlo con app-only; o
> 3. delegar en Power Automate/Office Scripts.
> No diseñar un job app-only que haga `PATCH` de Excel: fallará.

### Outbox

Tabla propuesta `sync_outbox`:

| Campo | Uso |
|---|---|
| `id` | UUID |
| `aggregate_type` | `solicitud`, `evaluacion`, `documento`, `reunion` |
| `aggregate_id` | UUID del agregado |
| `operation` | `crear_carpeta`, `subir_cv`, `crear_tarea_planner`, etc. |
| `payload` | JSON |
| `status` | `pendiente`, `procesando`, `ok`, `error` |
| `attempts` | Número de intentos |
| `next_attempt_at` | Backoff |
| `last_error` | Error tipificado |
| `created_at`, `updated_at` | Auditoría |

El worker toma filas con `FOR UPDATE SKIP LOCKED`. No se necesita Redis.

### Idempotencia

- Cada operación tiene una clave idempotente.
- Si se reintenta, no se duplica la carpeta, la tarea ni el correo.
- Guardar IDs externos apenas se crean.
- Si Graph creó algo pero falló la respuesta, reconciliar antes de reintentar.

### Estados de sync en la UI

- `PENDIENTE_SYNC`
- `CREANDO_CARPETA`
- `SUBIDO_A_SHAREPOINT`
- `PLANNER_OK`
- `ERROR_SYNC`
- `SINCRONIZADO`

La UI debe mostrar el estado real y un botón “Reintentar” cuando corresponda. Nunca mostrar “guardado” si Graph todavía no confirmó.

### Conflictos

- Planner: `ETag`/`If-Match`; ante `409/412`, releer y decidir.
- SharePoint: delta + `eTag`; no sobrescribir cambios humanos sin auditoría.
- Teams: la transcripción es inmutable; si se reemplaza, guardar versión.
- Postgres: transacciones y `version` en solicitudes/evaluaciones.

## 14. Evolución del modelo de datos

Además del esquema actual:

| Tabla / columna | Uso |
|---|---|
| `usuarios.entra_oid`, `usuarios.entra_tid` | Identidad Microsoft |
| `workspaces_microsoft` | Tenant, sitio, biblioteca, plan, buzón, buckets |
| `conexiones_microsoft` | Tokens delegados cifrados, si se usan |
| `solicitudes_evaluacion.sharepoint_folder_id` | Carpeta del candidato |
| `solicitudes_evaluacion.sharepoint_folder_url` | Enlace |
| `solicitudes_evaluacion.planner_task_id` | Tarea espejo |
| `solicitudes_evaluacion.planner_etag` | Control de concurrencia |
| `solicitudes_evaluacion.sync_estado` | Estado de sincronización |
| `solicitudes_evaluacion.last_sync_at` | Última sincronización |
| `documentos.proveedor` | `sharepoint` o `supabase` |
| `documentos.drive_id`, `item_id`, `web_url`, `etag` | Referencia externa |
| `reuniones` | Reunión, transcripción y vínculos |
| `sync_outbox` | Cola de operaciones |
| `sync_log` | Historial de intentos y errores |

Las migraciones deben ser revisadas por el rol de datos antes de aplicarse.

## 15. Seguridad y privacidad

- **Mínimo privilegio** en Graph.
- `Sites.Selected` cuando cubra la operación; validar antes de asumirlo.
- `Mail.Send` limitado por *application access policy*.
- Secretos en vault o variables seguras; nunca en git.
- Tokens delegados cifrados en reposo; no en el navegador.
- Auditoría con actor real y `request-id`.
- PII minimizada; no usar datos reales en desarrollo.
- Las evaluaciones psicolaborales pueden ser **datos sensibles**; requieren acceso restringido, retención y base legal.
- NDA, contrato de tratamiento de datos y anexo de seguridad.
- Plan de respuesta a incidentes.
- Revisar Ley 19.628 y Ley 21.719 (vigencia diciembre 2026).
- Revisar residencia de datos con Legal.
- Backups cifrados y prueba de restauración.
- Registro de accesos y revisiones periódicas.

## 16. Ambientes y acceso

| Ambiente | Tenant | Datos | Uso |
|---|---|---|---|
| Desarrollo / sandbox | Trial **Microsoft 365 Business Premium** (30 días, hasta 25 licencias) | Sintéticos | Construir, probar Graph y validar Conditional Access/Defender/Purview |
| Sandbox con AquaChile | Tenant de AquaChile (sitio/plan/buzón de prueba) | Controlados / anonimizados | Validar permisos y flujos reales |
| Producción | Tenant de AquaChile | Reales | Operación |

Reglas:

- No usar producción para desarrollo.
- No usar el tenant de desarrollo para datos de AquaChile.
- Empezar en solo lectura.
- Luego escritura en sitio/plan de prueba.
- Luego producción con revisión de seguridad.
- El trial puede expirar; no es producción.
- **Estrategia de costo:** trial Business Premium para tener Entra ID P1, Defender for Office 365 P1, Defender for Business y Purview DLP/Information Protection. Al vencer, si se quiere mantener el tenant de práctica, bajar a **1 licencia Business Basic (~USD 7/mes)**; confirmar términos con Microsoft.
- **Desactivar la renovación automática** del trial para evitar cobros.
- El Microsoft 365 Developer Program actual exige Visual Studio Professional/Enterprise o programas calificados; no asumir que el sandbox E5 es universal. Si no se califica, usar el trial o un sandbox acordado con TI.
- **Graph API no cobra por llamada**, pero no todos los features están en Basic: Planner Premium no está en Graph, las transcripciones de Teams dependen de política + application access policy, y Purview/Defender no son APIs de Graph.
- El asistente de entrevista es **pre-entrevista** (CV + descriptor + pauta); no hay análisis de audio en vivo. El VTT se procesa después de la reunión.

El detalle de qué pedir a TI se acuerda con el equipo de TI de AquaChile.

## 17. Hosting y costos

### Desarrollo y piloto

- Tu instancia actual puede alojar la API y el worker.
- Dockerizar API y worker.
- Postgres en Supabase.
- Archivos en SharePoint.
- TLS con Caddy/Traefik.
- Secretos fuera del repositorio.
- Backups de Postgres.
- Monitoreo básico.

Requisitos mínimos de la instancia para un piloto:

- 2 vCPU, 2–4 GB RAM.
- Disco suficiente para logs temporales, no para archivos.
- IP fija o DNS dinámico.
- Firewall y SSH con llaves.
- Actualizaciones automáticas de seguridad.

### Producción

- La instancia debe estar endurecida.
- O usar Render, Fly.io, Cloud Run o Azure Container Apps.
- El diseño debe ser portable: contenedores, configuración por entorno, sin estado local.
- No usar el free tier de Supabase para producción.
- El frontend y la API se despliegan en k3s y se exponen con Cloudflare Tunnel.

### Costos referenciales

Valores aproximados, no cotización:

| Componente | Desarrollo | Piloto | Producción |
|---|---|---|---|
| Microsoft 365 | Trial Business Premium (USD 0 por 30 días) | Licencias de AquaChile; si se mantiene sandbox, 1 Basic ~USD 7/mes | Licencias de AquaChile |
| Graph API | Gratis | Gratis | Gratis |
| Backend/worker | Instancia/local | ~USD 10–40/mes | ~USD 50–200/mes |
| Postgres | Supabase free | Supabase Pro ~USD 25/mes | Supabase Pro/Team o Azure PG |
| Frontend | k3s + Cloudflare Tunnel | k3s + Cloudflare Tunnel | k3s + Cloudflare Tunnel |
| Dominio/TLS | — | ~USD 10–15/año | ~USD 10–15/año |
| Monitoreo | Free tiers | Free/barato | ~USD 20–100/mes |
| Power Automate | No | Opcional | Opcional |
| LLM | Opcional | Opcional | Opcional |
| **Total** | **~USD 0–20/mes** | **~USD 50–100/mes** | **~USD 100–300/mes + soporte** |

Graph no cobra por llamada. El costo real está en el hosting, la base de datos, el monitoreo y el tiempo de operación.

Notas de licenciamiento (verificadas en la matriz oficial de Microsoft 365 para empresas):

- **Business Basic** incluye SharePoint Plan 1, Planner, Teams, Exchange Plan 1 y Power Automate cloud flows. Es suficiente para la integración Graph, pero no agrega Entra ID P1 ni Defender/Purview.
- **Business Standard** agrega apps de escritorio; no cambia los endpoints de Graph.
- **Business Premium** agrega Entra ID P1, Defender for Office 365 P1, Defender for Business y Purview DLP/Information Protection. Es el plan recomendado para el **trial**, porque permite probar Conditional Access y etiquetas de sensibilidad/DLP.
- El **trial** es de 30 días con hasta 25 licencias y requiere tarjeta. **Desactivar la renovación automática**. Al cancelar se borran los datos; al convertir a pago se conservan (confirmar términos con Microsoft).
- **Post-trial:** si se quiere mantener el tenant de práctica, 1 licencia Business Basic (~USD 7/mes). Confirmar con Microsoft que el tenant y la app registration sobreviven al cambio.
- "Graph API incluida en todos los planes" es correcto para la API, pero **no para todos los features**: Planner Premium no está en Graph, las transcripciones de Teams requieren política + application access policy, y Purview/Defender no son APIs de Graph.

Notas de Supabase (verificadas en su documentación):

- Free: 500 MB, se pausa tras 1 semana de inactividad; no sirve para producción.
- Pro: desde USD 25/mes; 8 GB de disco; sin pausa; backups diarios por 7 días.
- PITR: add-on de ~USD 100/mes por 7 días de retención.
- Región `sa-east-1` (São Paulo) disponible; revisar residencia con Legal.
- Los backups de base de datos no incluyen objetos de Storage.

## 18. Plan de entrega

> **Estado 2026-11-20:** las fases 1–3 ya se ejecutaron sin SSO y sin `cell_mapping`; el detalle real está en §22. Este plan conserva el alcance objetivo.

### Fase 0 — Descubrimiento (1 semana)

- Confirmar tenant, licencias, Planner básico/Premium, SharePoint, Teams y Exchange.
- Identificar sitio, biblioteca, plan, buckets y buzón.
- Revisar seguridad, legal y residencia de datos.
- Probar en Graph Explorer y tenant de desarrollo.
- Entregable: inventario, matriz de permisos, ADR y riesgos.

### Fase 1 — Conexión y lectura (2–3 semanas)

- Entra ID SSO.
- Registro de app y consentimiento.
- Connection wizard para configurar workspace.
- Lectura de Planner, SharePoint y Teams.
- Enlaces a Planner/SharePoint/Teams.
- Shell de Teams tab (opcional).
- Entregable: demo read-only con datos de sandbox.

### Fase 2 — Escritura y automatización (3–4 semanas)

- Crear carpetas y subir CV/descriptor.
- Copiar plantillas Word/Excel.
- Crear/actualizar tareas de Planner.
- Inyección de Excel por `cell_mapping` (OBO delegado o edición server-side del `.xlsx`; no app-only).
- Aprobación, correo y notificación.
- Outbox, idempotencia y auditoría.
- Entregable: flujo completo en sandbox.

### Fase 3 — Sync bidireccional y migración (2–3 semanas)

- Polling de Planner.
- Delta de SharePoint.
- Transcripciones de Teams.
- Manejo de conflictos con ETag.
- Importación de Excel/Planner/SharePoint existentes.
- Reporte de reconciliación.
- Entregable: sync estable y migración validada.

### Fase 4 — Piloto (2–3 semanas)

- 3–5 usuarios reales.
- Un sitio y un plan controlados.
- Métricas: tiempo ahorrado, errores, adopción.
- Revisión de seguridad.
- Entregable: informe de piloto y decisión de producción.

### Fase 5 — Producción

- Hardening, backups, monitoreo y alertas.
- Teams tab y capacitación.
- Documentación operativa.
- Plan de salida y revocación.
- Entregable: operación estable y soporte.

## 19. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Planner Premium no visible en Graph | Alto | Verificar licencia; adaptador Power Automate/Dataverse o tablero propio |
| Planner sin webhooks | Medio | Polling cada 1–5 min; Power Automate opcional |
| `Tasks.ReadWrite.All` es tenant-wide | Alto | Evaluar delegado; auditoría; aprobación de Seguridad |
| Excel no acepta app-only para escribir rangos | **Crítico** | OBO delegado, edición server-side del `.xlsx` o Power Automate; no prometer app-only |
| `Sites.Selected` no cubre una operación | Alto | Validar por endpoint; fallback delegado o permiso más amplio justificado |
| Transcripciones no habilitadas | Medio | Verificar política de Teams y Graph API access; fallback a notas manuales |
| Falta application access policy de Teams | Alto | Configurarla para los organizadores; sin ella app-only da 403 |
| Datos sensibles en transcripciones | Alto | Consentimiento, acceso restringido, retención, cifrado |
| Developer Program no disponible | Medio | Trial o sandbox acordado con TI; no asumir E5 gratis |
| Residencia de datos | Alto | Revisar con Legal; región de Supabase o Postgres en Chile |
| Hosting en instancia personal | Medio | Contrato, hardening, backups, plan de migración |
| Cupo de SharePoint | Medio | Estimación, alertas, retención, no copiar grabaciones |
| Acceso tardío de TI | Alto | Tenant de desarrollo, mocks, configuración por workspace |
| Adopción de usuarios | Medio | Teams tab, enlaces, notificaciones, capacitación |
| Scope creep | Alto | Fases y criterios de salida |

## 20. Lo que no se debe hacer

- No usar SharePoint como base de datos.
- No usar Planner para guardar el informe completo.
- No sincronizar dentro del request HTTP.
- No asumir que `Sites.Selected` cubre todas las operaciones; validarlo.
- No diseñar un job app-only que haga `PATCH` de Excel.
- No pedir contraseñas de usuarios.
- No guardar tokens en el navegador ni en git.
- No usar datos reales en desarrollo.
- No hacer doble escritura sin outbox/idempotencia.
- No asumir que Planner Premium funciona con Graph.
- No depender de Power Automate para la lógica central.
- No usar el free tier de Supabase en producción.
- No prometer integración real sin acceso al tenant.

## 21. Decisiones abiertas

1. ¿El producto es solo para AquaChile (single-tenant) o multiempresa?
2. ¿Planner es básico o Premium?
3. ¿Seguridad aprueba `Tasks.ReadWrite.All` o vamos por delegado/Power Automate?
4. ¿La app crea las reuniones de Teams o solo las vincula? **Decidido:** la app crea el evento con `isOnlineMeeting`.
5. ¿Qué buzón compartido se usará para los correos?
6. ¿Se mantiene Supabase Auth o se reemplaza por Entra ID?
7. ¿El frontend será web, Teams tab o ambos?
8. ¿Dónde se aloja producción y quién la mantiene?
9. ¿Cuál es el presupuesto mensual del piloto y de producción?
10. ¿Legal exige residencia de datos en Chile?
11. ¿Se usará LLM para transcripciones? **Decidido:** sí, con `LLM_MODE` (`mock`/`free` con MiMo-V2.6-Flash para demo / `cheap` OpenRouter para producción) — ver [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md). Queda confirmar retención y si el tier gratuito es invocable desde la API.
12. ¿Cuál es la política de retención de CV, informes y transcripciones?
13. ¿La escritura de Excel será por OBO delegado, edición server-side del `.xlsx` o Power Automate? **Decidido:** `.xlsx` nuevo en servidor; `cell_mapping` queda pendiente.
14. ¿La app crea el evento de Teams con `isOnlineMeeting` o solo vincula reuniones existentes? **Decidido:** lo crea con `isOnlineMeeting`.
15. ¿Se confirma que `Sites.Selected` cubre crear carpeta, subir, copiar y delta en el sandbox? **Pendiente de validar en el tenant real.**

## 22. Implementación real (2026-11-19)

La integración se implementó en el backend Express y el frontend React. No se reescribió el backend en Go.

### Fase 1 · Lectura

- Tabla `workspace_m365` para `tenant_dominio`, `site_id`, `drive_id`, `planner_group_id`, `planner_plan_id`, `organizer_id`, `sender_email` y `delta_link`. Los secretos no se guardan en la base.
- Cliente Microsoft Graph app-only con token cacheado, reintentos para `429/5xx`, paginación y errores tipificados con `request-id`.
- Lectura de tareas de Planner, ítems de SharePoint y reuniones de Teams.
- Los datos se muestran integrados en **Planner** (tareas + reuniones), **Archivos** (SharePoint) y la ficha de solicitud. `/m365` queda como configuración admin.
- Sin datos simulados: sin credenciales, los endpoints devuelven un error claro.

### Fase 2 · Escritura

- Cola `sync_outbox` con reclamo atómico (`FOR UPDATE SKIP LOCKED`), reintentos y backoff.
- Worker cada 5 s que crea la carpeta de SharePoint, crea la tarea de Planner (y el bucket si falta) y envía correo por Exchange.
- Endpoint `POST /api/m365/solicitudes/:id/sincronizar` para encolar carpeta y tarea.
- Endpoint `POST /api/m365/solicitudes/:id/enviar-correo` para encolar el correo.
- Los documentos se suben a SharePoint; Postgres guarda metadatos, enlace y texto extraído.

### Fase 3 · Flujo

- `POST /api/m365/solicitudes/:id/agendar` crea el evento de Teams con `isOnlineMeeting`, guarda fecha, hora y `joinWebUrl`, y encola carpeta y tarea.
- `POST /api/m365/solicitudes/:id/transcripcion` descarga el VTT de Teams y lo sube a la carpeta de SharePoint.
- `POST /api/m365/solicitudes/:id/generar-informe` genera un Excel con la evaluación y las preguntas del perfil aprobado del cargo (o de la familia si no hay perfil).
- `POST /api/m365/solicitudes/:id/generar-informe-ia` analiza el VTT con Salmi en `modo=informe`, valida que cada cita exista en la transcripción y genera un Excel con síntesis, fortalezas, brechas, competencias, respuestas de la pauta, apuntes y evidencia insuficiente.
- Sync cada 60 s: refleja los cambios de bucket de Planner en la app y avanza el cursor delta de SharePoint.

### Permisos de Graph usados

| Operación | Permiso de aplicación |
|---|---|
| Leer Planner | `Tasks.Read.All` |
| Crear tareas y buckets | `Tasks.ReadWrite.All` |
| Leer/escribir SharePoint | `Sites.Selected` con escritura al sitio (o `Sites.ReadWrite.All` como excepción aprobada) |
| Leer reuniones | `Calendars.Read` |
| Crear reuniones de Teams | `Calendars.ReadWrite` |
| Enviar correo | `Mail.Send` |
| Leer transcripciones | `OnlineMeetingTranscript.Read.All` + application access policy |

### Cómo activar el tenant real

1. Crear el tenant o usar el de AquaChile. Para desarrollo alcanza **Microsoft 365 Empresa Básico**; no incluye Entra ID P1, pero la integración no usa SSO.
2. En Entra ID, crear un **App registration single-tenant** y guardar `Application (client) ID`, `Directory (tenant) ID` y un client secret.
3. Agregar los permisos de aplicación de la tabla anterior y dar consentimiento de administrador.
4. Crear el sitio y la biblioteca de SharePoint, y el plan de Planner (dentro de un grupo de Microsoft 365). Obtener los IDs con Graph Explorer:
   - `GET /sites/{hostname}:/sites/{ruta}` → `site_id`.
   - `GET /sites/{site-id}/drives` → `drive_id`.
   - `GET /groups/{group-id}/planner/plans` → `plan_id`.
5. Configurar en el entorno del backend:
   ```
   AZURE_TENANT_ID=...
   AZURE_CLIENT_ID=...
   AZURE_CLIENT_SECRET=...
   ```
6. Reiniciar el backend, entrar a `/m365` como admin, guardar el workspace (incluido `sender_email`) y usar **Probar conexión**.

### Límites de esta fase

- SSO de Entra ID pendiente; hoy el acceso es con correo + contraseña (scrypt) y token firmado.
- No se usan plantillas ni `cell_mapping`: los informes se generan como un `.xlsx` nuevo con la librería `xlsx`, no con un PATCH de Excel en Graph.
- Las citas inválidas se descartan y se registran como evidencia insuficiente; no se reescriben los apuntes del evaluador.
- El delta de SharePoint solo avanza el cursor; los cambios no se importan a Postgres.
- La transcripción y los informes se ejecutan en el request; el outbox aún no los procesa de forma asíncrona.
- La escritura de Excel con app-only sigue sin implementarse.
- Sin tenant y app registration, la integración no autentica: Microsoft Graph devuelve un error y la pantalla lo muestra.
- Falta validar el flujo completo con un tenant real y una política de retención.

## 23. Referencias

- [Microsoft Graph — Planner overview](https://learn.microsoft.com/en-us/graph/api/resources/planner-overview)
- [Microsoft Graph — Create plannerTask](https://learn.microsoft.com/en-us/graph/api/planner-post-tasks)
- [Microsoft Graph — Change notifications](https://learn.microsoft.com/en-us/graph/change-notifications-overview)
- [Microsoft Graph — Permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)
- [Microsoft Graph — SharePoint sites](https://learn.microsoft.com/en-us/graph/api/resources/sharepoint)
- [Microsoft Graph — Excel overview](https://learn.microsoft.com/en-us/graph/api/resources/excel)
- [Microsoft Graph — Update range](https://learn.microsoft.com/en-us/graph/api/range-update)
- [Microsoft Graph — Teams transcripts](https://learn.microsoft.com/en-us/graph/api/resources/calltranscript)
- [Microsoft Graph — callTranscript delta](https://learn.microsoft.com/en-us/graph/api/calltranscript-delta)
- [Microsoft Graph — Create event](https://learn.microsoft.com/en-us/graph/api/user-post-events)
- [Microsoft 365 Developer Program](https://developer.microsoft.com/microsoft-365/dev-program)

Documentos internos:

- [`docs/arquitectura/ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md)
- [`docs/archivo/REQUERIMIENTOS_MVP.md`](../archivo/REQUERIMIENTOS_MVP.md)
- [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md)
