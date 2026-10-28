# Referencia técnica M365 — fuentes oficiales y restricciones verificadas

> **Fecha de revisión:** 2026-10-26.
> **Método:** lectura de documentación oficial de Microsoft Learn y Supabase Docs. No se accedió a ningún tenant ni se ejecutaron llamadas reales.
> **Uso:** complementa [`PRODUCTO_M365.md`](./PRODUCTO_M365.md) y [`ACCESO_M365_AQUACHILE.md`](./ACCESO_M365_AQUACHILE.md).
> **Advertencia:** Microsoft Graph cambia. Antes de implementar, validar versión, permisos y comportamiento en un sandbox. Las URLs de referencia están al final.

## 0. Hallazgos que cambian el diseño

Estos puntos salieron de la documentación oficial y afectan decisiones ya tomadas:

| # | Hallazgo | Impacto |
|---|---|---|
| 1 | **La actualización de rangos de Excel no soporta permisos de aplicación.** Solo acepta `Files.ReadWrite` delegado. | El worker no puede escribir Excel con app-only. Hay que usar OBO delegado o editar el `.xlsx` en servidor. |
| 2 | **Planner no tiene change notifications.** El delta de Planner es beta y, para `plannerUser`, solo delegado; no hay delta de `plannerTask` en v1.0. | El sync de Planner debe ser polling o Power Automate. |
| 3 | **Los planes Premium de Planner no están disponibles en Graph.** | Verificar licencia antes de prometer integración. |
| 4 | **Las transcripciones de Teams requieren application access policy** y una reunión asociada a un evento de calendario. | No sirve crear una reunión con `create onlineMeeting` sin evento. Hay que crear un evento con `isOnlineMeeting`. |
| 5 | **Las operaciones app-only de SharePoint (subir, copiar, crear carpeta) listan `Files.ReadWrite.All` o `Sites.ReadWrite.All`**, no `Sites.Selected`. | `Sites.Selected` es el objetivo de mínimo privilegio, pero hay que validar cada endpoint. |
| 6 | **El Microsoft 365 Developer Program actual exige Visual Studio Professional/Enterprise o programas calificados.** | No asumir sandbox E5 gratuito universal. |
| 7 | **Supabase Free se pausa tras una semana de inactividad; Pro cuesta desde USD 25/mes.** | No usar Free para producción ni para un piloto con usuarios reales. |
| 8 | **Graph usa `429` + `Retry-After` y recomienda delta/change notifications en vez de polling agresivo.** | El cliente Graph debe implementar backoff y usar delta donde exista. |
| 9 | **Business Basic incluye Graph, SharePoint Plan 1, Planner, Teams y Exchange; Premium agrega Entra ID P1, Defender y Purview.** | El trial Premium permite probar Conditional Access/DLP; para producción, verificar qué features dependen de licencia. |

## 1. Autenticación y permisos

### 1.1 Tipos de acceso

| Tipo | Cómo funciona | Cuándo usarlo |
|---|---|---|
| Delegado | La app actúa en nombre de un usuario firmado. Solo puede hacer lo que el usuario puede hacer. | Acciones del usuario, Excel, Planner si no se aprueba app-only. |
| Aplicación | La app actúa con su propia identidad, sin usuario. Es altamente privilegiado. | Worker, SharePoint, correo, sincronización en segundo plano. |

La documentación de Microsoft recomienda **delegado siempre que alcance**, porque aplicación puede acceder a datos de todo el tenant.

### 1.2 App registration

- Registrar la app en **Entra ID → App registrations**.
- Para el piloto, **single-tenant** en el tenant de AquaChile.
- Para SaaS multiempresa, **multi-tenant**; implica consentimiento por tenant y pruebas con Conditional Access.
- Guardar:
  - Application (client) ID.
  - Directory (tenant) ID.
  - Client secret o certificado.
  - Redirect URI.
- Preferir **certificado** o federated identity credential sobre secreto.
- El secreto/certificado va en un vault, nunca en git.
- Rotación periódica.

### 1.3 Client credentials (app-only)

```
POST https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token
Content-Type: application/x-www-form-urlencoded

client_id={client_id}
&scope=https://graph.microsoft.com/.default
&client_secret={client_secret}
&grant_type=client_credentials
```

- `scope` debe ser `https://graph.microsoft.com/.default` para pedir todos los permisos de aplicación consentidos.
- Los permisos de aplicación **siempre requieren consentimiento de administrador**.
- Solo Global Administrator o Privileged Role Administrator pueden consentir permisos de aplicación.
- Al cambiar permisos, hay que repetir el consentimiento.

### 1.4 Admin consent

Endpoint:

```
GET https://login.microsoftonline.com/{tenant}/v2.0/adminconsent
  ?client_id={client_id}
  &scope=https://graph.microsoft.com/.default
  &redirect_uri={redirect_uri}
  &state={state}
```

- Usar `/.default` para incluir permisos de aplicación.
- No usar `common` para consentimiento de administrador.
- El retorno incluye `admin_consent=True`, `tenant` y `state`.
- Validar `state` y no confiar en `tenant` para autenticar usuarios.

### 1.5 Delegado y OBO

- El usuario inicia sesión con MSAL/Entra.
- La API recibe un token de usuario.
- Para llamar Graph en nombre del usuario, la API puede:
  - usar el token delegado directamente; o
  - usar **On-Behalf-Of (OBO)** para obtener un token de Graph para ese usuario.
- OBO es útil para Excel, que no acepta app-only.
- Los refresh tokens deben cifrarse y almacenarse con cuidado; nunca en el navegador.

### 1.6 Conditional Access

- Si una política de Conditional Access aplica, Graph puede devolver `403 Forbidden` con `insufficient_claims`.
- La app debe manejar ese error y no asumir que es falta de permisos.
- Probar con un tenant que tenga Conditional Access antes de producción.

## 2. Comportamiento operativo de Graph

### 2.1 Errores

| Código | Significado | Acción |
|---|---|---|
| `400` | Request malformado | Corregir payload.
| `401` | Token ausente o inválido | Renovar token.
| `403` | Sin permiso, licencia o Conditional Access | Revisar permisos/política; `insufficient_claims` es Conditional Access.
| `404` | Recurso inexistente | No reintentar; marcar error.
| `409` | Conflicto | Reintentar con backoff; releer estado.
| `410` | Recurso o delta token inválido | Resync completo en delta.
| `412` | `If-Match` no coincide | Releer ETag y reintentar.
| `413` | Payload demasiado grande | Usar upload session o dividir.
| `429` | Throttling | Esperar `Retry-After`.
| `500/502/503/504` | Error transitorio | Backoff exponencial.
| `507` | Sin cuota | Alertar; no reintentar en loop.

- Usar el `request-id` de Graph en logs y tickets.
- No depender del `message`; usar `code`/`innerError.code`.

### 2.2 Throttling

- Graph devuelve `429` y `Retry-After` (segundos).
- Esperar el valor de `Retry-After` y reintentar.
- Si no hay header, usar backoff exponencial.
- No reintentar inmediatamente.
- Reducir operaciones por request y usar JSON batching cuando aplique.
- Preferir delta/change notifications sobre polling frecuente.

### 2.3 Delta y change notifications

- **Delta** es pull: se guarda `@odata.deltaLink` y se consulta después.
- **Change notifications** es push: webhooks, Event Hub o Event Grid.
- Delta puede devolver `410 Gone`; hay que reiniciar la sincronización completa.
- Delta puede repetir elementos; usar el último estado y trackear por `id`.
- Para SharePoint/OneDrive, `driveItem: delta` está soportado en v1.0.
- Para Planner, ver sección 3.
- Para Teams transcripts, `callTranscript: delta` está soportado en v1.0 solo con permiso de aplicación.

## 3. Planner

### 3.1 Alcance y licencias

- Graph trabaja con **planes básicos** de Planner.
- **Los planes y tareas Premium no están disponibles** en la API de Graph.
- Verificar con TI si el plan de AquaChile es básico o Premium.
- Si es Premium, alternativas:
  - Power Automate con conector de Planner.
  - API de Dataverse (Planner Premium se apoya en Dataverse).
  - Tablero propio fuera de Planner.

### 3.2 Recursos y campos

- `plannerPlan`: `id`, `title`, `container`, `createdDateTime`, `owner`.
- `plannerBucket`: `id`, `name`, `planId`, `orderHint`.
- `plannerTask`: `id`, `planId`, `bucketId`, `title`, `assignments`, `orderHint`, `percentComplete`, `priority`, `startDateTime`, `dueDateTime`, `createdDateTime`, `completedDateTime`, `@odata.etag`.
- `plannerTaskDetails`: `description`, `checklist`, `references`, `previewType`.
- Los IDs de Planner son de 28 caracteres, case-sensitive.
- `priority`: 0–10; 0/1 urgente, 2–4 importante, 5–7 medio, 8–10 bajo.
- `percentComplete: 100` marca completada.
- Asignaciones requieren `@odata.type: "#microsoft.graph.plannerAssignment"` y `orderHint`.

### 3.3 Actualización

```
PATCH /planner/tasks/{task-id}
If-Match: {etag}
Content-Type: application/json
```

- `If-Match` es obligatorio.
- Responde `204 No Content`, o `200` con `Prefer: return=representation`.
- Manejar `409` y `412`: releer, resolver y reintentar.
- No enviar propiedades que no cambian.

### 3.4 Permisos

| Operación | Delegado | Aplicación |
|---|---|---|
| Leer tareas | `Tasks.Read` | `Tasks.Read.All` |
| Crear/actualizar tareas | `Tasks.ReadWrite` | `Tasks.ReadWrite.All` |
| Crear/actualizar buckets | `Tasks.ReadWrite` | `Tasks.ReadWrite.All` |
| Leer planes del grupo | `Group.Read.All` o `Tasks.Read` | `Tasks.Read.All` |

- `Tasks.ReadWrite.All` es **de todo el tenant**.
- La alternativa delegada es `Tasks.ReadWrite`; solo ve los planes del usuario.

### 3.5 Sincronización

- **No hay change notifications de Planner** en la lista de recursos soportados de Graph.
- **No hay delta de `plannerTask` en v1.0.**
- `plannerUser: delta` existe solo en **beta** y solo **delegado** (`Tasks.Read`); sirve para cambios de objetos suscritos por el usuario.
- `plannerBucket: delta` existe solo en **beta**; aplicación `Tasks.Read.All` o delegado `Tasks.Read`.
- Por lo tanto, para app-only:
  - Polling de `GET /planner/plans/{plan-id}/tasks` y `/buckets`.
  - O Power Automate como fuente de eventos.
- Para delegado:
  - Se puede evaluar `plannerUser: delta` en beta, pero no es estable para producción.

### 3.6 Límites

| Límite | Valor |
|---|---|
| Tareas activas por plan | 3,000 |
| Tareas totales por plan | 9,000 |
| Buckets por plan | 200 |
| Planes por grupo/usuario | 400 |
| Asignados por tarea | 20 |
| Checklist por tarea | 20 |
| Referencias por tarea | 15 |
| Tareas asignadas a un usuario | 9,000 |

Estos límites pueden cambiar sin aviso. Diseñar archivado/limpieza si se superan.

## 4. SharePoint / OneDrive

### 4.1 Sitio y biblioteca

- Obtener sitio: `GET /sites/{hostname}:/{server-relative-path}`.
- Listar drives: `GET /sites/{site-id}/drives`.
- Guardar `site_id`, `drive_id`, `webUrl`.
- No hardcodear; va en `workspaces_microsoft`.

### 4.2 Carpetas

```
POST /drives/{drive-id}/items/{parent-id}/children
{
  "name": "Apellido_Nombre - Cargo",
  "folder": {},
  "@microsoft.graph.conflictBehavior": "rename"
}
```

- App-only listado: `Files.ReadWrite.All` (mínimo) o `Sites.ReadWrite.All`.
- `conflictBehavior`: `fail`, `replace`, `rename`.
- El response incluye `id`, `eTag`, `webUrl`.

### 4.3 Subida de archivos

**Archivo pequeño:**

```
PUT /drives/{drive-id}/items/{parent-id}:/{filename}:/content
Content-Type: {mime}
```

- Soporta hasta 250 MB.
- App-only: `Files.ReadWrite.All` o `Sites.ReadWrite.All`.
- No reemplaza contenido de archivos con sensitivity label usando app-only; requiere delegado.

**Upload session:**

```
POST /drives/{drive-id}/items/{parent-id}:/{filename}:/createUploadSession
```

- Recomendado para archivos >10 MiB o conexiones inestables.
- Fragmentos <60 MiB; tamaño múltiplo de 320 KiB.
- Respetar `expirationDateTime`.
- `507` si no hay cuota.
- PUT al `uploadUrl` sin `Authorization`.
- Se puede consultar estado con GET al `uploadUrl`.
- Cancelar con DELETE al `uploadUrl`.

**Recomendación:** para CV de hasta 5 MB, usar subida simple; para archivos mayores o inestables, upload session.

### 4.4 Copiar plantillas

```
POST /drives/{drive-id}/items/{item-id}/copy
{
  "parentReference": { "driveId": "...", "id": "..." },
  "name": "Informe - Cargo.xlsx"
}
```

- Responde `202 Accepted` + `Location` para monitorear.
- Operación asíncrona; hacer polling del monitor.
- Límite: 30,000 driveItems.
- **No se retienen metadatos ni permisos**; el copiado hereda permisos del destino.
- `includeAllVersionHistory` solo si se necesita historial.
- Cross-geo no soportado con app-only.
- App-only: `Files.ReadWrite.All` o `Sites.ReadWrite.All`.

### 4.5 Excel

**Restricción crítica:** `PATCH .../workbook/worksheets/{sheet}/range(...)` **no soporta permisos de aplicación**. Solo:

- Delegado `Files.ReadWrite` (o superior).
- No hay opción app-only en la tabla de permisos del endpoint.

Otras restricciones:

- Solo `.xlsx` (Office Open XML); `.xls` no soportado.
- Solo OneDrive for Business / SharePoint; no OneDrive Consumer.
- Sesiones: persistentes expiran ~5 min de inactividad; no persistentes ~7 min.
- Usar `workbook-session-id` para eficiencia.
- Rangos grandes pueden fallar; dividir.
- Unbounded ranges (`A:A`, `1:1`) no se pueden escribir.
- `null` en una matriz 2D significa “no tocar esa celda”.
- `""` limpia el valor.
- Valores, fórmulas y formatos se pueden actualizar por separado.

**Consecuencia:** el worker app-only no puede hacer `PATCH` de Excel. Opciones:

1. **OBO delegado** desde la API cuando el evaluador aprueba/guarda.
2. **Edición server-side del `.xlsx`** (por ejemplo, Open XML/excelize) y re-subida con app-only; validar que preserve formato, fórmulas, validaciones y gráficos.
3. **Power Automate/Office Scripts** con contexto de usuario; añade licencia y dependencia.

La decisión queda abierta y debe probarse con una plantilla real.

### 4.6 Delta de archivos

```
GET /drives/{drive-id}/root/delta
GET /drives/{drive-id}/root/delta?token=latest
```

- `@odata.nextLink` para páginas; `@odata.deltaLink` para siguientes cambios.
- `410 Gone` → reiniciar sincronización completa.
- Trackear por `id`, no por path; `parentReference.path` puede no venir.
- App-only: `Files.Read.All` (mínimo) o `Files.ReadWrite.All`/`Sites.ReadAll`/`Sites.ReadWrite.All`.
- Para permisos, `Sites.FullControl.All` si se necesita escanear jerarquías; evitar.

### 4.7 `Sites.Selected`

- `Sites.Selected` permite acceso solo a sitios autorizados.
- Se configura con un grant a nivel de sitio en SharePoint Online.
- La documentación por endpoint de SharePoint suele listar `Files.ReadWrite.All`/`Sites.ReadWrite.All`, no `Sites.Selected`.
- **Validar en sandbox** que `Sites.Selected` cubre: crear carpeta, subir, copiar, leer, delta.
- Si no cubre una operación, decidir:
  - delegado `Files.ReadWrite` (más acotado al usuario), o
  - `Files.ReadWrite.All`/`Sites.ReadWrite.All` (más amplio, requiere justificación).

## 5. Teams y transcripciones

### 5.1 Crear la reunión correctamente

Para que Graph pueda leer la transcripción, la reunión debe estar asociada a un evento de calendario.

Recomendado:

```
POST /users/{user-id}/events
{
  "subject": "Entrevista - {candidato}",
  "start": { "dateTime": "...", "timeZone": "America/Santiago" },
  "end": { "dateTime": "...", "timeZone": "America/Santiago" },
  "isOnlineMeeting": true,
  "onlineMeetingProvider": "teamsForBusiness",
  "attendees": [...]
}
```

- Permiso app-only: `Calendars.ReadWrite`.
- Delegado: `Calendars.ReadWrite`.
- La respuesta incluye `onlineMeeting`/`onlineMeetingUrl`; guardar IDs.
- No usar `create onlineMeeting` sin evento si se necesitan transcripciones: la API de transcripciones no lo soporta.

### 5.2 Permisos

| Operación | Delegado | Aplicación |
|---|---|---|
| Leer reunión | `OnlineMeetings.Read` | `OnlineMeetings.Read.All` |
| Leer transcripción | `OnlineMeetingTranscript.Read.All` | `OnlineMeetingTranscript.Read.All` |
| Crear reunión/evento | `Calendars.ReadWrite` | `Calendars.ReadWrite` |
| Descubrir transcripciones | — | `OnlineMeetingTranscript.Read.All` (delta) |

- `OnlineMeetings.Read.All` y `OnlineMeetings.ReadWrite.All` son solo de aplicación.
- `OnlineMeetingTranscript.Read.All` existe en delegado y aplicación.
- Para aplicación, se requiere **application access policy** con el app ID y el user ID del organizador.
- Configuración con PowerShell:
  - `New-CsApplicationAccessPolicy`
  - `Grant-CsApplicationAccessPolicy`
  - Puede tardar hasta 30 minutos en aplicar.
- Sin política: `403 No application access policy found for this app`.

### 5.3 Leer transcripciones

```
GET /users/{user-id}/onlineMeetings/{meeting-id}/transcripts
GET /users/{user-id}/onlineMeetings/{meeting-id}/transcripts/{transcript-id}
GET /users/{user-id}/onlineMeetings/{meeting-id}/transcripts/{transcript-id}/content
```

- La reunión debe existir y no haber expirado.
- Formatos:
  - `text/vtt` (con speaker attribution).
  - `application/vnd.microsoft.graph.transcript+text` (sin speaker).
- Si el tenant deshabilita speaker attribution, `text/vtt` devuelve `403 SpeakerAttributionNotAllowed`; usar el formato sin speaker.
- Si el tenant deshabilita Graph API access to transcripts, devuelve `403 GraphAccessToTranscriptsDisabled`; no hay workaround.
- El formato `.docx` está deprecado desde 2023.
- Los cambios de formato y controles de speaker attribution entran en vigor a fines de julio de 2026; validar.

### 5.4 Delta de transcripciones

```
GET /users/{user-id}/onlineMeetings/getAllTranscripts(meetingOrganizerUserId='{user-id}',startDateTime={...})/delta
```

- v1.0.
- Solo aplicación: `OnlineMeetingTranscript.Read.All`.
- Requiere application access policy.
- Devuelve `@odata.nextLink`/`@odata.deltaLink`.
- Es la mejor forma de descubrir transcripciones nuevas sin polling de todas las reuniones.
- Conocidos: `$top` puede no devolver `nextLink`; puede devolver elementos ya sincronizados.

### 5.5 Requisitos de tenant

- Política de transcripción de Teams activa para los organizadores.
- Graph API access to transcripts habilitado.
- Speaker attribution habilitado si se necesitan nombres.
- Application access policy asignada.
- Retención de transcripciones definida.
- Consentimiento/aviso a participantes.
- La reunión no debe estar expirada.

## 6. Exchange / correo

```
POST /users/{sender}/sendMail
Content-Type: application/json

{
  "message": { ... },
  "saveToSentItems": true
}
```

- Permisos: delegado `Mail.Send` o aplicación `Mail.Send`.
- Respuesta `202 Accepted`; no garantiza entrega inmediata.
- Guarda en Sent Items por defecto.
- Permite adjuntos en JSON o MIME.
- `Mail.Send` de aplicación puede enviar como cualquier usuario; limitar con **application access policy** a un buzón.
- La política se configura con Exchange PowerShell (`New-ApplicationAccessPolicy`/`Set-ApplicationAccessPolicy`).
- Sin política, el permiso es demasiado amplio.
- Verificar licencia del buzón compartido.

## 7. Supabase

### 7.1 Postgres y RLS

- Supabase entrega Postgres real, no una abstracción.
- RLS combina **grants** y **policies**; habilitar RLS no revoca grants.
- En proyectos existentes, `anon`/`authenticated` pueden tener grants automáticos; revocarlos y otorgar solo lo necesario.
- `service_role` bypassa RLS; usarlo solo en servidor.
- Las políticas deben usar `to authenticated` y `auth.uid()`; no confiar en `user_metadata`.
- Indexar las columnas que usan las políticas.
- Probar RLS con pgTAP (`supabase test db`).

### 7.2 Backups

- Pro: backups diarios por 7 días.
- Team: 14 días.
- Enterprise: hasta 30 días.
- PITR: add-on de pago (~USD 100/mes por 7 días de retención).
- Los backups de base de datos **no incluyen** objetos de Storage.
- Free: no incluye backups automáticos; exportar con `supabase db dump`.
- Probar restauración, no solo backup.

### 7.3 Regiones

- Regiones específicas incluyen `sa-east-1` (São Paulo).
- La región determina dónde se almacena el dato primario.
- La selección de región no es prueba de cumplimiento regulatorio.
- Si Legal exige Chile, evaluar otra opción (Azure Database for PostgreSQL u otro proveedor con región en Chile).

### 7.4 Precios y producción

- Free: 500 MB, se pausa tras 1 semana de inactividad; 2 proyectos activos.
- Pro: desde USD 25/mes; 8 GB de disco; sin pausa; backups 7 días; 250 GB egress.
- Team: desde USD 599/mes; SOC2/ISO 27001; 14 días de backups.
- Compute se cobra aparte; Micro incluido con créditos.
- PITR: USD 100/mes por 7 días.
- Para producción, usar Pro o superior. No Free.
- Supabase Storage no es necesario si los archivos viven en SharePoint.

## 8. Microsoft 365 Developer Program

- La página actual indica que el programa está disponible para **suscriptores de Visual Studio Professional/Enterprise y miembros de programas calificados**.
- Entrega una suscripción **Microsoft 365 E5 Developer** gratuita y renovable, con datos de ejemplo.
- Renueva mientras se use para desarrollo.
- No es producción.
- No da acceso al tenant de AquaChile.
- Si no se califica, alternativas:
  - trial de Microsoft 365,
  - sandbox de AquaChile,
  - tenant de pruebas acordado con TI.

## 8.1 Licencias, trial y límites por plan

### Qué incluye cada plan Business

| Capacidad | Basic | Standard | Premium |
|---|---|---|---|
| SharePoint Plan 1 | ✅ | ✅ | ✅ |
| Planner / To Do / Lists | ✅ | ✅ | ✅ |
| Teams (reuniones, grabación, transcripciones) | ✅ | ✅ | ✅ |
| Exchange Plan 1 (buzón y `sendMail`) | ✅ | ✅ | ✅ |
| Power Automate cloud flows | ✅ | ✅ | ✅ |
| Apps de escritorio Word/Excel/PowerPoint | ❌ (web/mobile) | ✅ | ✅ |
| Entra ID P1 (Conditional Access) | ❌ (Free) | ❌ (Free) | ✅ |
| Defender for Office 365 P1 | ❌ | ❌ | ✅ |
| Defender for Business | ❌ | ❌ | ✅ |
| Purview DLP / Information Protection | ❌ | ❌ | ✅ |

### Graph API y licencias

- **Graph API no cobra por request** y está disponible con los planes Business.
- **No todos los features están disponibles en Basic**:
  - Planner Premium no está expuesto en Graph (ver §3).
  - Las transcripciones de Teams requieren política del tenant + *application access policy* (ver §5).
  - Purview/Defender son productos de compliance/seguridad, no endpoints de Graph.
  - Algunas APIs avanzadas de compliance pueden requerir licencias adicionales.
- Por lo tanto: “Graph API incluida en todos los planes” es correcto para la API, pero **no para todos los features**.

### Trial de 30 días

- **Business Premium** es el mejor trial técnico: permite probar Entra ID P1, Conditional Access, Defender/Safe Links/Attachments y Purview DLP/etiquetas de sensibilidad.
- Trial típico: 30 días, hasta 25 licencias, requiere tarjeta.
- **Desactivar la renovación automática** en `admin.microsoft.com` para evitar el cobro.
- Al cancelar/vencer, **los datos del tenant se eliminan**. Si se convierte a pago, se conservan (confirmar términos vigentes).
- Post-trial: si se quiere mantener el tenant de práctica, **1 licencia Business Basic (~USD 7/mes)**. Confirmar con Microsoft que el tenant y la app registration sobreviven al cambio.
- El tenant del trial es **nuevo** y no contiene datos de AquaChile. Solo datos sintéticos.

### Qué probar en el trial por ser Premium

1. **Conditional Access:** verificar que el worker con client credentials y los tokens delegados no sean bloqueados por políticas de IP/dispositivo.
2. **Defender for Office 365:** subir CV/plantillas y confirmar que Safe Attachments/Safe Links no bloqueen ni demoren el flujo.
3. **Purview:** aplicar una etiqueta de sensibilidad o política DLP a un archivo de prueba y validar cómo se comporta Graph al leer/escribir.
4. **Teams:** transcripción + speaker attribution + application access policy.
5. **Excel:** confirmar que la escritura de rangos requiere delegado (`Files.ReadWrite`), no app-only.

## 9. Impacto en la arquitectura

### 9.1 Excel

| Opción | Ventaja | Riesgo |
|---|---|---|
| OBO delegado | Usa la API oficial de Excel; preserva formato. | Requiere usuario y token delegado; no sirve para background puro. |
| Edición server-side `.xlsx` | Funciona app-only y en background. | Puede perder formato/fórmulas/validaciones; hay que probar con plantilla real. |
| Power Automate/Office Scripts | Bajo código. | Licencia, dependencia y límites. |

**Decisión pendiente:** elegir después de probar una plantilla real. No prometer inyección Excel app-only.

### 9.2 Planner

- El sync será **polling** o Power Automate.
- No prometer webhooks de Planner.
- Verificar si el plan es básico; si es Premium, replantear.

### 9.3 SharePoint

- `Sites.Selected` es el objetivo, pero validar cada operación.
- Si una operación no lo acepta, elegir delegado o un permiso más amplio con justificación.
- No usar `Sites.FullControl.All`.

### 9.4 Teams

- Crear la reunión como **evento de calendario** con `isOnlineMeeting`.
- Configurar application access policy.
- Verificar políticas de transcripción y speaker attribution.
- Usar `callTranscript: delta` para descubrir transcripciones.

### 9.5 Identidad

- Entra ID SSO para usuarios.
- Single-tenant para el piloto.
- Multi-tenant solo si se productiza.
- El rol sigue en Postgres.

## 10. Matriz de validación en sandbox

Antes de escribir código de producción, validar en Graph Explorer/Postman y guardar `request-id`:

| # | Prueba | Endpoint | Permiso | Resultado esperado |
|---|---|---|---|---|
| 1 | Obtener sitio | `GET /sites/{host}:/{path}` | Sites.Read.All / Selected | 200 con `id` |
| 2 | Listar drives | `GET /sites/{site-id}/drives` | Files.Read.All / Selected | 200 |
| 3 | Crear carpeta | `POST /drives/{id}/items/{parent}/children` | Files.ReadWrite.All / Selected | 201 |
| 4 | Subir CV | `PUT .../content` | Files.ReadWrite.All / Selected | 201 |
| 5 | Upload session | `POST .../createUploadSession` | Files.ReadWrite.All / Sites.ReadWrite.All | 200 + uploadUrl |
| 6 | Copiar plantilla | `POST /drives/{id}/items/{item}/copy` | Files.ReadWrite.All / Sites.ReadWrite.All | 202 + Location |
| 7 | Leer Excel | `GET .../workbook/worksheets` | Files.ReadWrite delegado | 200 |
| 8 | Escribir Excel | `PATCH .../range` | Files.ReadWrite delegado | 200 |
| 9 | Delta SharePoint | `GET /drives/{id}/root/delta` | Files.Read.All | 200 |
| 10 | Listar plan | `GET /groups/{id}/planner/plans` | Tasks.Read.All / Tasks.Read | 200 |
| 11 | Listar tareas | `GET /planner/plans/{id}/tasks` | Tasks.Read.All / Tasks.Read | 200 |
| 12 | Crear tarea | `POST /planner/tasks` | Tasks.ReadWrite.All / Tasks.ReadWrite | 201 |
| 13 | Actualizar tarea | `PATCH /planner/tasks/{id}` + If-Match | Tasks.ReadWrite.All / Tasks.ReadWrite | 204/200 |
| 14 | Crear evento Teams | `POST /users/{id}/events` | Calendars.ReadWrite | 201 |
| 15 | Listar transcripciones | `GET /users/{id}/onlineMeetings/{id}/transcripts` | OnlineMeetingTranscript.Read.All | 200 |
| 16 | Descargar VTT | `GET .../content` | OnlineMeetingTranscript.Read.All | 200 text/vtt |
| 17 | Delta transcripciones | `GET .../getAllTranscripts(...)/delta` | OnlineMeetingTranscript.Read.All | 200 |
| 18 | Enviar correo | `POST /users/{sender}/sendMail` | Mail.Send | 202 |

Si una prueba falla por permisos, no seguir codificando; resolver el permiso o cambiar el diseño.

## 11. Fuentes oficiales

### Microsoft Graph

- [Authentication and authorization overview](https://learn.microsoft.com/en-us/graph/auth/)
- [Get access without a user](https://learn.microsoft.com/en-us/graph/auth-v2-service)
- [Permissions overview](https://learn.microsoft.com/en-us/graph/permissions-overview)
- [Permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)
- [Throttling](https://learn.microsoft.com/en-us/graph/throttling)
- [Errors](https://learn.microsoft.com/en-us/graph/errors)
- [Delta query](https://learn.microsoft.com/en-us/graph/delta-query-overview)
- [Change notifications](https://learn.microsoft.com/en-us/graph/change-notifications-overview)
- [JSON batching](https://learn.microsoft.com/en-us/graph/json-batching)

### Entra ID

- [Register an app](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)
- [Single and multitenant apps](https://learn.microsoft.com/en-us/entra/identity-platform/single-and-multi-tenant-apps)
- [Admin consent](https://learn.microsoft.com/en-us/entra/identity-platform/v2-admin-consent)

### Planner

- [Planner overview](https://learn.microsoft.com/en-us/graph/api/resources/planner-overview)
- [plannerTask](https://learn.microsoft.com/en-us/graph/api/resources/plannertask)
- [plannerTaskDetails](https://learn.microsoft.com/en-us/graph/api/resources/plannertaskdetails)
- [plannerBucket](https://learn.microsoft.com/en-us/graph/api/resources/plannerbucket)
- [Create plannerTask](https://learn.microsoft.com/en-us/graph/api/planner-post-tasks)
- [Update plannerTask](https://learn.microsoft.com/en-us/graph/api/plannertask-update)
- [Create plannerBucket](https://learn.microsoft.com/en-us/graph/api/planner-post-buckets)
- [Planner limits](https://learn.microsoft.com/en-us/planner/planner-limits)
- [plannerUser delta (beta)](https://learn.microsoft.com/en-us/graph/api/planneruser-list-delta?view=graph-rest-beta)
- [plannerBucket delta (beta)](https://learn.microsoft.com/en-us/graph/api/plannerbucket-delta?view=graph-rest-beta)

### SharePoint / OneDrive / Excel

- [Get a site](https://learn.microsoft.com/en-us/graph/api/site-get)
- [List drives](https://learn.microsoft.com/en-us/graph/api/drive-list)
- [Create folder](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children)
- [Upload small files](https://learn.microsoft.com/en-us/graph/api/driveitem-put-content)
- [Upload session](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession)
- [Copy driveItem](https://learn.microsoft.com/en-us/graph/api/driveitem-copy)
- [driveItem delta](https://learn.microsoft.com/en-us/graph/api/driveitem-delta)
- [Excel overview](https://learn.microsoft.com/en-us/graph/api/resources/excel)
- [Update range](https://learn.microsoft.com/en-us/graph/api/range-update)

### Teams

- [List transcripts](https://learn.microsoft.com/en-us/graph/api/onlinemeeting-list-transcripts)
- [Get callTranscript](https://learn.microsoft.com/en-us/graph/api/calltranscript-get)
- [callTranscript delta](https://learn.microsoft.com/en-us/graph/api/calltranscript-delta)
- [Application access policy for online meetings](https://learn.microsoft.com/en-us/graph/cloud-communication-online-meeting-application-access-policy)
- [Create event](https://learn.microsoft.com/en-us/graph/api/user-post-events)

### Exchange

- [Send mail](https://learn.microsoft.com/en-us/graph/api/user-sendmail)
- [Limit mailbox access](https://learn.microsoft.com/en-us/graph/auth-limit-mailbox-access)

### Supabase

- [Database overview](https://supabase.com/docs/guides/database/overview)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Backups](https://supabase.com/docs/guides/platform/backups)
- [Regions](https://supabase.com/docs/guides/platform/regions)
- [Pricing](https://supabase.com/pricing)

### Microsoft 365 Developer Program

- [Microsoft 365 Developer Program](https://developer.microsoft.com/en-us/microsoft-365/dev-program)
- [Developer Program FAQ](https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq)
