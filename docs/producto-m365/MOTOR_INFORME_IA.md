# Motor de informe con IA — Pipeline VTT → JSON → Excel

> **Fecha:** 2026-10-28 (actualizado 2026-11-24).
> **Estado:** Implementado (parcial). El pipeline VTT → JSON → Excel existe en Express, valida citas y usa las preguntas del perfil del cargo. Las plantillas/cell mapping y la aprobación humana siguen pendientes.
> **Complementa:** [`PRODUCTO_M365.md`](./PRODUCTO_M365.md) y [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md).
> **Contexto:** traduce las 3 etapas del "Proyecto: Automatización del Proceso de Evaluación Psicolaboral" (documento del cliente) a un diseño implementable sobre nuestra arquitectura Postgres + Graph + worker.

## Estado de implementación (2026-11-24)

| Pieza | Estado |
|---|---|
| Descarga del VTT de Teams y carga a SharePoint | Implementado (`m365.service.ts`, `graph.client.ts`). |
| Prompt a Salmi con JSON esperado y citas | Implementado con `modo=informe`: system prompt estricto, sin markdown y sin el límite de 150 palabras del chat. |
| Generación de Excel con síntesis, fortalezas, brechas, competencias y preguntas | Implementado con la librería `xlsx` en el servidor. |
| Preguntas de la pauta | Implementado: usa el perfil aprobado del cargo y, si no existe, la pauta de la familia. |
| Subida del Excel a SharePoint y metadatos en Postgres | Implementado. |
| Validación de que cada cita existe en el VTT | Implementado: las citas inexistentes se descartan y pasan a `evidencia_insuficiente`. |
| Apuntes del evaluador y observaciones del proceso | Implementado en la hoja `Resumen`. |
| Plantillas por familia y `cell_mapping` | Pendiente; `familias_cargo_plantillas` existe pero no se usa en el flujo. |
| Aprobación humana y transición de estado | Pendiente; el evaluador revisa el Excel fuera de la app. |
| Procesamiento asíncrono por outbox | Pendiente; transcripción e informe se ejecutan en el request. |

La implementación usa el asistente interno (OpenCode Go con respaldo OpenRouter) como LLM. No analiza audio en vivo ni escribe celdas de una plantilla Excel con Graph; genera un archivo nuevo y lo sube a SharePoint.

### Simulación local

`backend/src/modules/m365/entrevista-coordinador.vtt` contiene una entrevista de Coordinador de Operaciones. `backend/scripts/simular-informe.mjs` carga el VTT, ejecuta el endpoint real y muestra el Excel resultante:

```bash
cd backend
node scripts/simular-informe.mjs
```

La validación comprueba que las 7 preguntas del perfil estén en la hoja `Preguntas y respuestas` y que al menos una tenga respuesta respaldada por la transcripción. En la última ejecución: 7/7 preguntas presentes y 7/7 respondidas.

## 0. Mapeo: proyecto del cliente → nuestra arquitectura

| Etapa del cliente | Nuestra implementación | Fase |
|---|---|---|
| **Etapa 1** — Al recibir Forms: crear carpeta, guardar CV, copiar plantillas por familia | API Express recibe solicitud → `sync_outbox` → worker Graph: carpeta + CV + pauta Excel/entrevista Word generadas (plantillas externas opcionales) | Implementado |
| **Etapa 2** — Copilot analiza y rellena el Excel del informe por celda | VTT de Teams → contexto → LLM (JSON) → validación → Excel nuevo (cell mapping pendiente) | Implementado (parcial) |
| **Etapa 3** — Asistente en vivo que sugiere preguntas | Asistente **pre-entrevista** en la app: CV + descriptor + pauta → 5 brechas + 5 preguntas sugeridas. No analiza audio en vivo. | Fase 4 |
| (implicito) Estado en Planner + correo al analista | Worker Graph: bucket Planner + `sendMail` | Fase 2 |
| Forms como entrada | Nuestro formulario `/postular` o `/solicitud/nueva` reemplaza Forms (o se recibe por webhook como fase posterior) | Fase 1–2 |

**Diferencia clave con el planteamiento original del cliente:** ellos usan Power Automate + agente de Copilot. Nosotros hacemos lo mismo desde la API Express/worker con Graph y un LLM configurable, sin depender de licencias de Copilot y con auditoría en Postgres.

## 1. Timing de la transcripción (dato verificado)

La pregunta "¿se puede leer lo que pasa mientras hay reunión?" tiene respuesta clara:

- **En la interfaz de Teams:** sí hay transcripción en vivo.
- **Vía Graph/API:** **no**. Graph no expone el stream en vivo. El artefacto `callTranscript` solo existe **después de que la reunión termina**, cuando Teams termina de procesarla.
- Retardo documentado: normalmente pocos minutos; peor caso **hasta ~60 minutos**.
- Por eso la UI tiene estado `transcript_status`: `pendiente → disponible → error`.

Consecuencias de diseño:

1. **Etapa 2 (informe) es asíncrona por definición:** la IA corre después de la reunión, no durante.
2. **Etapa 3 (asistente) no necesita transcripción:** sugiere preguntas desde CV + descriptor + pauta, que están disponibles *antes* de la entrevista. Cubre el requisito del cliente ("sugiera preguntas de profundización") sin tiempo real.
3. Si algún día se quiere análisis en vivo real, sería vía bot/Azure Communication Services (complejo, costo por minuto) o Copilot oficial (add-on USD 18–21/user/mes). **Fuera del alcance actual.**

## 2. Pipeline completo

```
[1] Reunión termina
      │  evento de calendario con isOnlineMeeting; finaliza por hora real
      │  (o por hora programada si no hubo transcripción → fallback)
      ▼
[2] Worker descubre la transcripción
      │  callTranscript: delta (app-only) o list por reunión
      │  descarga VTT (text/vtt con <v Speaker>)
      ▼
[3] Construcción de CONTEXTO
      ├── roles: ENTREVISTADOR = psicólogo/reclutador AquaChile
      │          CANDIDATO = interesado en el puesto
      ├── solicitud: familia, cargo, ubicación, aspectos a indagar
      ├── CV del candidato + descriptor del cargo
      └── pauta de entrevista de la familia
      ▼
[4] LLM (modo LLM_MODE, temp 0.2, JSON schema estricto)
      │  system prompt = skill entrevista-psicolaboral (ver §4)
      │  regla: sin evidencia con cita → no se inventa
      ▼
[5] Validación en Go (duro, no blanda)
      │  schema OK + timestamps citados existen en el VTT
      │  si falla 2 veces → ERROR_LLM visible en UI (fallback manual)
      ▼
[6] Escritura en Excel por cell_mapping + notas de recomendación
      ▼
[7] Estado → Entrevista Realizada (+ bucket Planner + evento auditoría)
      │  el evaluador revisa y aprueba (Human-in-the-Loop)
      ▼
[8] Aprobación → informe final → correo al analista
```

## 3. JSON de salida (schema propuesto)

```json
{
  "participantes": {
    "entrevistador": { "nombre": "...", "origen_identificacion": "speaker_tag|inferido" },
    "candidato": { "nombre": "...", "origen_identificacion": "speaker_tag|inferido" }
  },
  "sintesis": "resumen en 3-4 frases",
  "fortalezas": [{ "texto": "...", "cita": "00:04:12 --> 00:04:30" }],
  "brechas": [{ "texto": "...", "cita": "00:09:01 --> 00:09:15" }],
  "competencias": [
    { "nombre": "Adaptación|Comunicación|Trabajo en equipo|Responsabilidad|Ajuste técnico",
      "escala_1_5": 4, "justificacion": "...", "cita": "00:..." }
  ],
  "ajuste_cargo": "ALTO|MEDIO|BAJO",
  "categoria_sugerida": "Recomendado|Recomendado con observaciones|No recomendado",
  "recomendacion_apuntes": "texto para el evaluador",
  "evidencia_insuficiente": ["sección sin sustento"],
  "observacion_proceso": ["indicios de pregunta indebida o sesgo, si los hay"]
}
```

Reglas del schema:

- **Toda afirmación va con cita** (timestamps que existan en el VTT).
- `categoria_sugerida` es **sugerencia**; aprueba solo el evaluador (HITL).
- `observacion_proceso` captura problemas del proceso (preguntas fuera de política), **nunca** se usa como criterio de evaluación del candidato.
- Sin markdown ni texto fuera del JSON.

## 4. Skill `entrevista-psicolaboral`

**Idea:** una única skill/documento que se carga antes de procesar cualquier transcripción. Fuente única con dos consumidores:

```
.agents/skills/entrevista-psicolaboral/SKILL.md   (o docs/system-prompt.md)
        │
        ├──► Demo: OpenCode la carga y procesa el VTT (MiMo free, USD 0)
        │
        └──► Producto: la API Go la envía como system prompt del LLM
```

Cumple el pendiente `CHECKLIST_ETAPA2 §C` ("system-prompt.md con temp 0.2, json_schema, regla Evidencia insuficiente y citas obligatorias").

### Contenido de la skill

1. **Identificación de participantes**
   - `ENTREVISTADOR = psicólogo/reclutador AquaChile`; `CANDIDATO = interesado en el puesto`.
   - Usar tags `<v Speaker>` del VTT. Si no existen, inferir por dinámica (quién pregunta/responde) y **marcar `origen_identificacion: inferido`** para que el evaluador confirme.
   - Requisito de tenant: **speaker attribution ON** (si no, se usa el formato sin speaker y la inferencia es menos fiable).

2. **Filtrado de la conversación**
   - **Se ignora:** saludos, small talk, logística ("le envío el link", "¿probó con la cámara?"), paletas/llenos ("ehh", "hm"), ruido técnico de la transcripción.
   - **Se descarta y NO va al informe:** datos sensibles protegidos (salud, religión, política, estado civil, edad, etnia). Si el entrevistador hace una pregunta indebida, se registra en `observacion_proceso`, jamás como criterio de evaluación.
   - **Anti-bias:** evaluar solo hechos observables y respuestas del candidato; nunca inferir por apariencia, origen o voz.
   - **Solo relevancia al cargo:** lo que no conecte con descriptor o pauta queda en `contexto_descartado` (se archiva, no se borra; auditoría).

3. **Extracción con evidencia**
   - Cada fortaleza/brecha/competencia exige cita con timestamps y texto literal.
   - Sin cita → `evidencia_insuficiente`; nunca al informe.

4. **Mapeo a competencias:** las 5 del repo (Adaptación, Comunicación, Trabajo en equipo, Responsabilidad, Ajuste técnico), escala 1–5 + justificación con cita.

5. **Categoría/recomendación:** solo como sugerencia + apuntes. El evaluador aprueba.

6. **Salida:** JSON estricto del §3, sin nada fuera.

### Skills futuras derivadas

| Skill | Función | Fase |
|---|---|---|
| `entrevista-psicolaboral` | Filtrado VTT → JSON | Fase 3 |
| `asistente-entrevista` | CV + pauta → preguntas sugeridas (Etapa 3) | Fase 4 |
| `validador-informe` | 2ª pasada: verifica que cada cita existe en el VTT (anti-alucinación) | Fase 4 |

## 5. Modelos (verificados 2026-10-28) y `LLM_MODE`

| Modelo | Costo input/output por M tokens | Uso |
|---|---|---|
| `opencode/mimo-v2.6-flash-free` | **0 / 0** | **Demo (USD 0)** |
| `openrouter/xiaomi/mimo-v2.6-flash` | 0.14 / 0.28 | Producción barata (~centavos por informe) |
| `opencode-go/mimo-v2.5` | 0.14 / 0.28 | Alternativa |
| `opencode-go/mimo-v2.5-pro` | 0.435 / 0.87 | Si flash se queda corto en calidad |
| Copilot (Microsoft) | USD 18–21/user/mes | Opcional futuro, dentro de Teams |

Configuración:

```
LLM_MODE=mock    → respuestas fijas (CI / sin red)
LLM_MODE=free    → mimo-v2.6-flash-free (demo, USD 0)
LLM_MODE=cheap   → openrouter mimo-v2.6-flash (~centavos/informe)
```

### Advertencia sobre el tier gratuito

- El modelo gratis de OpenCode **puede que solo sea invocable desde OpenCode** y no desde la API Go. Validarlo con una prueba de 15 min cuando haya sandbox:
  - Si funciona desde Go → la demo usa `LLM_MODE=free` directo.
  - Si no → la demo dispara el análisis desde OpenCode (script) sobre el VTT guardado; el producto usa el asistente interno (OpenCode Go con respaldo OpenRouter) con el mismo prompt/schema. **El pipeline no cambia**, solo quién invoca.
- Tiers gratuitos: **solo datos sintéticos**, sin PII real; rate limits → reintento y estado `pendiente`; sin SLA → fallback a `mock` con error visible en UI.

## 6. Escritura en Excel

Restricción verificada: `PATCH .../workbook/worksheets/{sheet}/range(...)` **no soporta app-only**; solo `Files.ReadWrite` delegado.

| Opción | Cómo | Estado |
|---|---|---|
| **OBO delegado** (recomendado) | El guardado se dispara desde una acción del evaluador; la API usa su token delegado con la API oficial de Excel | **Pendiente de decisión** |
| Edición server-side | El worker edita el `.xlsx` (excelize/Open XML) con app-only y re-sube | Alternativa; riesgo de alterar formato/fórmulas |
| Power Automate | Conector de Excel con contexto de usuario | Añade licencia y dependencia |

Reglas:

- Validar `cell_mapping` antes de escribir; rango inexistente → error tipificado `CELL_MAPPING_INVALID`.
- Usar `workbook-session-id` para agrupar escrituras (sesión persistente ~5 min inactividad).
- Solo `values`; no tocar fórmulas ni formato.
- Si falla la escritura → estado `ERROR_LLM`/`ERROR_EXCEL` visible; nunca mostrar éxito sin confirmación.

## 7. Finalización de la reunión

| Señal | Acción |
|---|---|
| Existe transcripción (`endDateTime` real) | Estado `Entrevista Realizada` con hora real + evento de auditoría |
| Pasó la hora programada sin transcripción | `Entrevista Realizada (sin transcripción)`; la app ofrece subir notas Word manualmente (fallback existente) |
| Transcripción disponible minutos después | El worker completa el informe y actualiza el estado |

- Guardar `scheduled_end` (del evento) y `actual_end` (del transcript).
- La transición la valida el servidor (máquina de estados `transicionar_solicitud` existente) con `actor` real.
- Planner mueve a bucket `Entrevista_Realizada` (con ETag/`If-Match`).

## 8. Guardrails (la skill es blanda; el código es duro)

1. La API Go **valida siempre** el JSON contra el schema: sin `citas` no pasa.
2. Verifica que cada timestamp citado existe realmente en el VTT.
3. Si la validación falla 2 veces → `ERROR_LLM` en UI y el evaluador completa a mano.
4. **Nunca** se escribe el Excel con contenido que no pasó validación.
5. `categoria_sugerida` nunca finaliza la solicitud sola: aprueba el evaluador.
6. Logs con `request-id` (Graph) y `llm_request_id`, sin PII ni transcripción completa en logs.

## 9. Sandbox para practicar (trial Microsoft 365)

Al crear un trial de Microsoft 365:

- **Un tenant = un directorio.** No se crea una cuenta por servicio: SharePoint, Teams, Exchange, Planner, Forms, Power Automate y Entra vienen incluidos y comparten los mismos usuarios.
- **Plan recomendado para el trial: Business Premium** (30 días, hasta 25 licencias). Además de SharePoint/Teams/Planner/Exchange, incluye **Entra ID P1, Defender for Office 365 P1, Defender for Business y Purview DLP/Information Protection**, que permiten probar Conditional Access, Safe Links/Attachments y etiquetas de sensibilidad — justo lo que puede afectar al worker y a la subida de CVs/plantillas.
- **Post-trial:** si se quiere mantener el tenant de práctica, pasar a **1 licencia Business Basic (~USD 7/mes)**. Business Basic incluye SharePoint Plan 1, Planner, Teams, Exchange Plan 1 y Power Automate cloud flows. **Confirmar términos vigentes con Microsoft antes de asumirlo.**
- **Graph no cobra por llamadas** ni exige licencia extra, pero **no todos los features están disponibles en Basic**: Planner Premium no está en Graph, las transcripciones de Teams dependen de política + app access policy, y Purview/Defender no son APIs de Graph.

### Checklist de puesta en marcha (~1 hora)

1. Crear trial (1 admin Global Admin + tarjeta) → anotar `tenant_id`. Dominio `xxx.onmicrosoft.com`.
2. **Desactivar la renovación automática** en `admin.microsoft.com` para no pasar a pago.
3. Visitar SharePoint/Teams/Outlook una vez para provisionar servicios.
4. Crear 4 usuarios de prueba (`analista1`, `evaluador1`, `jefatura1`, `admin1`) — reciben licencia automáticamente.
5. Teams Admin → política de reuniones con **transcripción ON** y **speaker attribution ON**.
6. Entra ID → App registration (single tenant) → permisos → **admin consent**.
7. Configurar **application access policy** (Teams transcripciones + buzón `Mail.Send`) con PowerShell.
8. Graph Explorer: listar drives, plan, tareas, enviar correo de prueba → guardar `request-id`.
9. Probar los escenarios exclusivos de Premium: Conditional Access, Safe Links/Attachments y etiqueta de sensibilidad/DLP sobre un archivo de prueba.
10. Correr la matriz de 18 pruebas de `M365_REFERENCIA_TECNICA.md` §10.

### Reglas del trial

- Se renueva **automáticamente a pago**; cancelar o desactivar renovación antes de vencer.
- Al vencer/cancelar **se borran los datos**: sandbox desechable, solo datos sintéticos, exportar antes.
- Si se convierte a pago (por ejemplo, 1 licencia Basic), los datos del tenant se conservan; confirmar con Microsoft.
- Es un tenant **nuevo**, distinto al de AquaChile. La validación real con sus sitios/plan/transcripciones va después en su tenant (ver `ACCESO_M365_AQUACHILE.md`).
- 30 días alcanzan para las fases 0–1 (validación de Graph + demo del motor de informe).


## 9.1 Flujo operativo de llamadas — asistente pre-entrevista y pipeline post-reunión

### Decisión clave

**No se analiza audio en tiempo real.** Se descarta la ingesta de audio con bots/Azure Communication Services por costo y complejidad. El soporte durante la llamada se limita a:

1. **Antes/al inicio:** generación de preguntas con CV + descriptor + pauta (llamada síncrona corta al LLM).
2. **Durante:** el evaluador toma notas en la app o en el Word enlazado.
3. **Después:** análisis asíncrono del VTT de Teams y prellenado del informe.

```
[1. Aprovisionamiento] → [2. Pre-entrevista] → [3. Entrevista] → [4. Post-reunión]
• evento Teams          • CV + cargo          • notas del evaluador  • VTT Teams
• carpeta SharePoint    • LLM detecta brechas • preguntas sugeridas  • LLM + citas
• plantillas + Planner  • 5 preguntas clave   • sin captura de audio • Excel + Planner
```

### Paso 1 — Aprovisionamiento automático

- La API Go crea el evento de Teams: `POST /users/{id}/events` con `isOnlineMeeting: true` y `onlineMeetingProvider: teamsForBusiness`.
- El worker crea la carpeta en SharePoint: `/Reclutamiento/[Año-Mes]/[Candidato_Cargo]/`.
- Copia el CV, el descriptor de cargo, la pauta de evaluación y un documento de notas en blanco.
- Crea la tarea en Planner en el bucket `Evaluación Recibida` o `Entrevista Agendada`.
- Registra IDs externos (`sharepoint_folder_id`, `planner_task_id`, `teams_meeting_id`) y eventos de auditoría.

### Paso 2 — Asistente de preguntas pre-entrevista

- El evaluador abre el expediente en la app antes de la reunión.
- La API carga CV, descriptor y pauta.
- Llamada **síncrona corta** al LLM:

  > "Analiza este CV contra este descriptor de cargo. Identifica 5 brechas técnicas o conductuales y genera 5 preguntas clave de profundización."

- La UI muestra un panel lateral con las preguntas recomendadas. El evaluador las usa como guía; puede ignorarlas o editarlas.
- No hay captura de micrófono, bot ni streaming. La llamada usa el mismo `LLM_MODE` (`free`/`cheap`/`mock`).
- Respuesta esperada: JSON con `brechas[]` y `preguntas[]`; se valida en Go antes de mostrarse.

### Paso 3 — Entrevista y notas humanas

- La reunión ocurre en Teams con transcripción activa (política del tenant).
- El evaluador toma notas cualitativas en el panel de la app o en el Word enlazado en SharePoint.
- No se procesa audio en vivo; el valor está en las preguntas sugeridas y en el análisis posterior.

### Paso 4 — Pipeline post-reunión

1. La reunión termina y Teams genera el VTT (`text/vtt`, con `<v Speaker>` si speaker attribution está activo).
2. El worker detecta la transcripción con `callTranscript: delta` o listado por reunión.
3. Consolida contexto: VTT + notas + CV + descriptor + pauta + skill `entrevista-psicolaboral`.
4. El LLM genera el JSON con citas (ver §3).
5. Validación en Go: schema, timestamps existentes y anti-alucinación.
6. Prellena Excel (`cell_mapping`) vía OBO delegado o edición server-side; nunca app-only.
7. Actualiza Planner a `Informe Enviado`, envía correo por Exchange y registra auditoría.
8. El evaluador revisa y aprueba (HITL) antes del cierre definitivo.

### Permisos y endpoints de la integración

| Servicio | Endpoint / acción | Permiso | Tipo |
|---|---|---|---|
| SSO | `GET /me` | `User.Read` | Delegado |
| SSO | Sesión OIDC | `openid`, `profile`, `email`, `offline_access` | Delegado |
| SharePoint | `POST /drives/{id}/items/{parent}/children` | `Sites.Selected` (validar por endpoint) | Aplicación |
| SharePoint | `PUT .../content`, `POST .../copy` | `Files.ReadWrite.All` o `Sites.ReadWrite.All` si `Sites.Selected` no cubre | Aplicación |
| Planner | `PATCH /planner/tasks/{id}` | `Tasks.ReadWrite.All` | Aplicación |
| Teams | `POST /users/{id}/events` (`isOnlineMeeting`) | `Calendars.ReadWrite` | Aplicación |
| Teams VTT | `GET /users/{id}/onlineMeetings/{id}/transcripts/{id}/content` | `OnlineMeetingTranscript.Read.All` + application access policy | Aplicación |
| Excel | `PATCH .../workbook/worksheets/{sheet}/range` | `Files.ReadWrite` | **Delegado** |
| Exchange | `POST /users/{sender}/sendMail` | `Mail.Send` + application access policy | Aplicación |

> `openid/profile/email` no son permisos de Graph: son scopes OIDC de la sesión. Para `GET /me` se necesita `User.Read` delegado.

### Gobernanza de IA

- **Prompts stateless:** cada llamada se construye solo con los documentos y el VTT del `solicitud_id`; no hay memoria global entre candidatos.
- **Sin reentrenamiento:** producción debe usar proveedor con **Zero Data Retention (ZDR)** o acuerdo comercial. Los tiers gratuitos se usan **solo con datos sintéticos**.
- **Aislamiento:** RLS en PostgreSQL por `solicitud_id` y `evaluador_id`; el worker valida el alcance antes de leer/escribir.
- **Logs:** guardar `request-id`/`llm_request_id`, nunca la transcripción completa ni PII.
- **Retención:** definir cuánto se guardan VTT, notas e informes; borrar/anonimizar según política.
- **HITL:** la IA sugiere; el evaluador aprueba. Ninguna categoría se finaliza automáticamente.

### Notas de implementación

- El asistente pre-entrevista **no reemplaza** la transcripción ni el análisis post-reunión.
- Si no hay VTT (reunión sin transcripción), el flujo cae a notas manuales y estado `Entrevista Realizada (sin transcripción)`.
- Si el LLM falla o no valida, la UI muestra `ERROR_LLM` y el evaluador completa el informe a mano.
- No prometer "análisis en vivo" en la demo: lo que se muestra en vivo son las preguntas sugeridas, no el procesamiento de la conversación.

## 10. Plan de fases actualizado

| Fase | Contenido | Costo demo |
|---|---|---|
| 0 | Descubrimiento + sandbox trial + 18 pruebas Graph | 0 |
| 1 | SSO Entra + lectura Planner/SharePoint/Teams | 0 |
| 2 | Carpetas + CV + plantillas + tareas Planner + reunión + correo | 0 |
| **3** | **Motor de informe: VTT → skill → JSON → Excel → estados** | **0 (MiMo free)** |
| 4 | Asistente Etapa 3 (preguntas) + skill `validador-informe` | 0 |
| 5 | Producción en tenant AquaChile: modelo `cheap`, monitoreo, Teams tab | centavos/informe |

Pitch: **demo gratis, producción por uso** (centavos por informe; Copilot oficial solo si ellos lo quieren pagar).

## 11. Decisiones abiertas

1. **Excel:** ¿OBO delegado o edición server-side? (Impacta la Fase 3.)
2. **Asistente:** decidido que sea **pre-entrevista** (CV + descriptor + pauta, sin audio en vivo). Queda definir el prompt exacto y el formato del panel.
3. ¿El modelo gratis de OpenCode es invocable desde la API Go? (Prueba de 15 min en sandbox.)
4. ¿El formulario de entrada sigue siendo Forms del cliente o usamos nuestro `/postular`? (Recomendado: el nuestro; Forms sería fase posterior con webhook.)
5. Confirmar que la demo usa **solo datos sintéticos** (fixture Marcos T. / VTT inventado).
6. ¿Se mantiene el trial en Business Premium y luego se baja a 1 licencia Business Basic, o se cancela al vencer? (Confirmar términos con Microsoft.)

## 12. Fuentes

- [Microsoft Graph — callTranscript](https://learn.microsoft.com/en-us/graph/api/calltranscript-get)
- [Microsoft Graph — callTranscript delta](https://learn.microsoft.com/en-us/graph/api/calltranscript-delta)
- [Microsoft Graph — Excel update range](https://learn.microsoft.com/en-us/graph/api/range-update)
- [Microsoft Graph — Create event](https://learn.microsoft.com/en-us/graph/api/user-post-events)
- [Microsoft 365 plans (Business)](https://www.microsoft.com/en-us/microsoft-365/business/compare-all-microsoft-365-business-products)
- [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md)
- [`PRODUCTO_M365.md`](./PRODUCTO_M365.md)
