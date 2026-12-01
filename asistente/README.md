<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">Asistente Salmi · AquaChile</h1>

<p align="center">
  Pod interno que sanitiza el contexto, conversa con el LLM y devuelve planes que el backend valida y ejecuta.
</p>

---

## 1. Qué es

Salmi es el asistente con IA de la plataforma. Tiene dos superficies:

- **Público:** orienta a postulantes sobre cargos, empresa, áreas y proceso de postulación.
- **Interno:** ayuda a los cuatro roles de la consola y actúa como agente operativo del dashboard.

El pod del asistente es un servicio `ClusterIP` sin Ingress. No tiene `DATABASE_URL` ni acceso a Supabase, SharePoint, Planner o Graph. Todo dato sensible pasa primero por el backend, que autoriza y recorta el contexto.

## 2. Arquitectura

```text
Navegador
  └── widget React (público / dashboard)
        │ POST /api/asistente/publico/chat
        │ POST /api/asistente/chat
        ▼
aquachile-api (Express)
  ├── sesión y rate limit
  ├── resuelve solicitudId/candidatoId → perfil autorizado
  └── cliente HTTP interno
        │ Authorization: Bearer <token interno>
        ▼
aquachile-asistente (ClusterIP :8080)
  ├── sanitiza perfil (PII + prompt injection)
  ├── selecciona conocimiento público
  ├── construye el prompt
  ├── llama a OpenCode Go o OpenRouter
  └── valida la salida
        │
        ▼
OpenCode Go / OpenRouter
```

- El navegador nunca envía el CV ni el contexto crudo: solo identificadores.
- El backend resuelve el perfil con la misma autorización que `GET /api/solicitudes/:id`.
- El pod no ejecuta herramientas: en modo agente devuelve un plan JSON y el backend lo valida, confirma y ejecuta.
- El CV y los documentos salen de la carpeta autorizada de la solicitud; el backend extrae el texto y lo recorta antes de enviarlo.

## 3. Modos y superficies

| Modo | Dónde | Contexto | Objetivo |
|---|---|---|---|
| Público | Landing y páginas públicas | FAQ + vacantes publicadas | Orientar a postulantes |
| General | `/asistente` | Conocimiento del panel, sin datos de candidatos | Ayuda de uso |
| Con contexto | `/asistente` | Perfil autorizado y sanitizado de una solicitud o candidato | Resumir experiencia, brechas y preguntas |
| Agente | `/asistente` | Identidad, herramientas y resultados de lecturas | Consultar y proponer acciones |

## 4. Roles y herramientas

El catálogo se filtra en el backend y se revalida en cada herramienta y confirmación. La fuente de verdad es `catalogoParaRol` en `backend/src/modules/asistente/asistente.herramientas.ts`; debe coincidir con `GET /api/asistente/identidad`.

| Grupo | Herramientas | admin | analista | evaluador | jefatura |
|---|---|:---:|:---:|:---:|:---:|
| Personas y solicitudes | `buscar_persona`, `ver_ficha`, `listar_solicitudes` | sí | sí | sí | sí |
| Indicadores | `ver_estadisticas` | sí | sí | sí | sí |
| Reclutamiento | `listar_postulaciones`, `buscar_postulacion`, `ver_postulacion`, `buscar_postulaciones_ats`, `listar_usuarios` | sí | sí | no | no |
| Operación | `ver_carpeta`, `ver_correos`, `ver_planner` | sí | sí | sí | no |
| Cambio de estado | `cambiar_estado` | sí | no | sí | no |
| Planner | `mover_planner` | sí | sí | sí | no |
| Asignación y postulaciones | `asignar_responsable`, `aceptar_postulacion`, `rechazar_postulacion`, `rechazar_postulaciones_por_filtro` | sí | sí | no | no |
| Agenda y comunicaciones | `agendar_entrevista`, `enviar_correo` | sí | sí | no | no |
| Informes | `generar_informe`, `generar_informe_ia` | sí | sí | no | no |

- **Administrador:** todas las herramientas.
- **Analista:** todas menos `cambiar_estado`.
- **Evaluador:** solo sus solicitudes asignadas; sin postulaciones, asignación, entrevistas ni informes.
- **Jefatura:** lectura y seguimiento; sin carpeta, correos, Planner ni escrituras.

## 5. Cómo funciona el agente

```text
Usuario del dashboard
  └── /api/asistente/conversaciones/:id/mensajes
        ├── identidad: nombre, rol, alcance
        ├── catálogo de herramientas filtrado por rol
        ├── pod: {"tipo":"respuesta"} o {"tipo":"herramienta", ...}
        ├── lectura → backend ejecuta y vuelve a preguntar (máx. 6 pasos)
        └── escritura → propuesta en asistente_acciones → Permitir / Denegar
```

- El backend revalida rol, argumentos y pertenencia; no confía en el prompt.
- Las propuestas de escritura expiran a los 10 minutos y se ejecutan una sola vez.
- Cada propuesta, confirmación, cancelación y error queda en `eventos_auditoria`.
- Cada mensaje guarda `metadata.resultados` con el JSON de las herramientas para que la UI muestre tablas y tarjetas sin parsear el texto.
- Si un turno falla antes de guardar la respuesta, el mensaje del usuario se elimina para no dejar duplicados.
- El chat público no usa el modo agente ni ve herramientas.

## 6. Guardrails y datos

El CV se trata como **dato no confiable**:

| Superficie | Datos que viajan al proveedor |
|---|---|
| Público | Mensaje e historial; nunca perfil de candidato |
| General | Mensaje, historial y FAQ de la consola; nunca perfil |
| Con contexto | Mensaje, historial y perfil sanitizado de la solicitud |
| Agente | Mensaje, historial, identidad, catálogo de herramientas y resultados de lecturas autorizadas |

Dentro del modo con contexto:

- **Se envía:** cargo, familia, estado, observaciones sanitizadas, experiencia, formación, habilidades y certificaciones.
- **No se envía:** nombre del candidato, responsable, RUT, correo, teléfono, dirección, edad, nacionalidad, estado civil, salud, religión, política, etnia, referencias personales ni historial de otros candidatos.

El módulo `src/politicaPerfil.ts` normaliza el texto, descarta secciones personales, enmascara identificadores, conserva solo secciones laborales permitidas y neutraliza instrucciones dentro del documento. El perfil se delimita con `<perfil_no_confiable>` y el system prompt prohíbe obedecer instrucciones del CV.

Salmi puede resumir experiencia, señalar fortalezas, detectar brechas, sugerir preguntas y decir qué evidencia falta. **No** puede recomendar contratar o rechazar, asignar puntajes, comparar candidatos, usar datos sensibles ni inventar experiencia.

> Los tiers gratuitos de OpenRouter no son aptos para PII real. Mientras el entorno use datos sintéticos, no se deben habilitar CV ni datos personales reales.

## 7. Modelos y fallback

Decisión vigente: **OpenCode Go · `deepseek-v4.1-flash`** como principal y **OpenRouter** como respaldo.

```env
LLM_CADENA=opencode:deepseek-v4.1-flash,openrouter:openai/gpt-4o-mini,openrouter:google/gemma-4-26b-a4b-it:free
OPENCODE_BASE_URL=https://opencode.ai/inference/go/openai/v1
OPENCODE_API_KEY=oc_sk_...
LLM_TIMEOUT_MS=55000
LLM_MAX_TOKENS=4000
```

- Si falta `OPENCODE_API_KEY`, el pod usa el siguiente proveedor de la cadena.
- Los modelos OpenRouter consecutivos se envían como `model` + `models` para que OpenRouter haga failover nativo.
- Si toda la cadena falla, el backend responde `503` y el widget muestra un fallback determinístico.
- `LLM_MAX_TOKENS=4000` evita que se corte el informe completo de una transcripción.
- El proveedor LLM es el límite compartido cuando aumenta la concurrencia.

## 8. Endpoints

### Público

```http
POST /api/asistente/publico/chat
Content-Type: application/json

{ "mensaje": "¿Cómo postulo?", "historial": [] }
```

Sin sesión. Límites: 10 mensajes/minuto/IP y 40/día/IP. Si se agota la cuota, responde `429`.

### Interno

```http
POST /api/asistente/chat
x-usuario-id: <uuid>
Content-Type: application/json

{
  "mensaje": "Resume la experiencia",
  "historial": [],
  "solicitudId": "20000000-0000-4000-8000-000000000003"
}
```

También acepta `candidatoId` para la ficha `/candidatos/:id`. Sin contexto, Salmi responde ayuda general del panel.

### Agente

```http
GET    /api/asistente/identidad
GET    /api/asistente/conversaciones
POST   /api/asistente/conversaciones
PATCH  /api/asistente/conversaciones/:id/contexto
GET    /api/asistente/conversaciones/:id
POST   /api/asistente/conversaciones/:id/mensajes
POST   /api/asistente/conversaciones/:id/acciones/:accionId/confirmar
POST   /api/asistente/conversaciones/:id/acciones/:accionId/cancelar
PATCH  /api/asistente/conversaciones/:id
DELETE /api/asistente/conversaciones/:id
```

## 9. Configuración

Variables no sensibles en `k8s/asistente/configmap.yaml`:

| Variable | Uso |
|---|---|
| `LLM_CADENA` | Cadena de proveedores y modelos en orden de intento. |
| `OPENCODE_BASE_URL` / `OPENROUTER_BASE_URL` | Endpoints compatibles con OpenAI. |
| `LLM_TIMEOUT_MS` / `LLM_MAX_TOKENS` | Timeout y tamaño máximo de respuesta. |
| `PERFIL_SOLO_EXPERIENCIA` | Conserva solo secciones laborales. |
| `PERFIL_BLOQUEAR_IDENTIFICADORES` | Enmascara PII. |
| `PROMPT_INJECTION_GUARD` | Neutraliza instrucciones dentro del CV. |
| `PERFIL_SECCIONES_PERMITIDAS` | Secciones que se conservan. |
| `MAX_CONTEXT_CHARS` / `MAX_CV_CHARS` | Recorte de contexto y CV. |
| `MAX_HISTORIAL_TURNOS` | Turnos de historial que se envían. |

Secretos en `aquachile-asistente-secrets`: `OPENCODE_API_KEY`, `OPENROUTER_API_KEY` (opcional) y `ASISTENTE_INTERNAL_TOKEN`. El backend solo recibe el token interno; las API keys del LLM quedan en el pod.

## 10. Interfaz

- Widget público y panel interno comparten componentes de chat.
- Las respuestas con herramientas se muestran como tarjetas y tablas, no como texto plano.
- Las escrituras muestran **Permitir** y **Denegar**, con expiración visible.
- Estados: cargando, vacío, error, sin cuota, propuesta pendiente y propuesta expirada.
- El diseño es accesible y responsivo; los botones tienen etiquetas claras y foco visible.

## 11. Pruebas

```bash
bun --filter asistente test
```

Estado al 2026-12-01: **7 archivos y 59 pruebas en verde**. Cubren sanitización, prompt injection, fallback, configuración, contrato del agente, endpoint público e interno y salud.

## Documentación relacionada

- [Operación y despliegue](../docs/OPERACION.md)
- [Backend](../backend/README.md)
- [Frontend](../frontend/README.md)
- [README principal](../README.md)
