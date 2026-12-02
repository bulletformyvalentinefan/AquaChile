# Asistente Salmi — arquitectura

> Estado: producto en operación controlada con agente operativo (2026-11-27). Datos sintéticos de alta fidelidad.

## Acceso por rol

Salmi interno está disponible para los cuatro roles. El catálogo se filtra en el backend y el alcance de los datos sigue la regla de cada rol.

| Rol | Acceso | Herramientas |
|---|---|---|
| Administrador | Completo | Las 22 herramientas. |
| Analista | Reclutamiento, postulaciones, candidatos y solicitudes | Las 22 menos `cambiar_estado`. |
| Evaluador | Solo sus solicitudes asignadas | 10: `buscar_persona`, `ver_ficha`, `listar_solicitudes`, `ver_carpeta`, `ver_correos`, `ver_planner`, `ver_estadisticas`, `cambiar_estado`, `mover_planner`, `agendar_entrevista`. Sin postulaciones, asignación ni informes. |
| Jefatura | Lectura y seguimiento | 4: `buscar_persona`, `ver_ficha`, `listar_solicitudes`, `ver_estadisticas`. Sin carpeta, correos, Planner ni escrituras. |

El backend no confía en el catálogo del prompt: revalida rol, argumentos y pertenencia en cada herramienta y en cada confirmación.

## Superficies

| Superficie | Dónde | Qué responde | Contexto que usa |
|---|---|---|---|
| Salmi público | Landing y páginas públicas | Cargos, empresa, áreas y proceso de postulación | FAQ pública + vacantes publicadas |
| Asistente general | `/asistente` (General) | Consola interna, roles, estados, documentos y proceso | `CONOCIMIENTO_PANEL`; sin datos de candidatos |
| Asistente con contexto | `/asistente` (una persona) | Ficha, carpeta, CV, brechas y entrevista | Perfil autorizado y sanitizado de la solicitud |
| Agente del dashboard | `/asistente` (cualquier hilo) | Consulta y **propone acciones**: estados, Planner, correos, entrevistas e informes | Identidad + herramientas + contexto |

El pod elige el prompt según `modo` y la presencia de `perfil`. Una conversación
`general` no envía perfil; una de solicitud o candidato sí. En `modo: agente` el
pod devuelve JSON y el backend ejecuta las herramientas.

## Componentes

```
Navegador
  └── widget React (público / dashboard)
        │  POST /api/asistente/chat
        │  POST /api/asistente/publico/chat
        ▼
aquachile-api (Express)
  ├── sesión y rate limit
  ├── resuelve solicitudId → perfil autorizado
  └── cliente HTTP interno
        │  Authorization: Bearer <token interno>
        ▼
aquachile-asistente (ClusterIP :8080)
  ├── sanitiza perfil (PII + prompt injection)
  ├── selecciona conocimiento público
  ├── construye prompt
  ├── OpenCode Go: DeepSeek V4.1 Flash 1017
  ├── OpenRouter: GPT-4o mini → Gemma (respaldo)
  └── valida salida
        │
        ▼
OpenCode Go / OpenRouter
```

- El pod **no** tiene `DATABASE_URL` ni acceso a Supabase.
- El navegador **nunca** envía el CV ni el contexto crudo: solo ids.
- El backend resuelve el perfil con la misma autorización que `GET /api/solicitudes/:id`.
- El pod no ejecuta herramientas: en modo agente devuelve un plan JSON y el backend lo valida, confirma y ejecuta.
- El CV y los documentos salen de la carpeta autorizada de la solicitud. El backend extrae el texto al subir el archivo y lo recorta antes de enviarlo al pod. El detalle está en [`docs/arquitectura/DOCUMENTOS_Y_SHAREPOINT.md`](../arquitectura/DOCUMENTOS_Y_SHAREPOINT.md).
- Límites de uso: público 10/min y 40/día por IP; interno 20/min y 200/día por usuario. Son contadores en memoria de la API, no del pod.
- La carga del 2026-11-27 soportó 100 mensajes simples y 40 conversaciones de agente concurrentes sin errores; el proveedor LLM es el límite compartido.

## Agente operativo del dashboard

El agente vive solo en el asistente interno. El pod nunca toca la base ni Graph.

```
Usuario del dashboard
  └── /api/asistente/conversaciones/:id/mensajes
        ├── identidad: nombre, rol, alcance
        ├── catálogo de herramientas filtrado por rol
        ├── pod: {"tipo":"respuesta"} o {"tipo":"herramienta", ...}
        ├── lectura → backend ejecuta y vuelve a preguntar (máx. 6 pasos)
        └── escritura → propuesta en asistente_acciones → Permitir / Denegar
```

Herramientas principales:

- Lectura: `buscar_persona`, `ver_ficha`, `ver_postulacion`, `listar_solicitudes`,
  `listar_postulaciones`, `ver_carpeta`, `ver_correos`, `ver_planner`,
  `ver_estadisticas`, `listar_usuarios`.
- Escritura (con confirmación): `cambiar_estado`, `mover_planner`,
  `asignar_responsable`, `aceptar_postulacion`, `rechazar_postulacion`,
  `agendar_entrevista`, `enviar_correo`, `generar_informe`,
  `generar_informe_ia`.

Reglas:

- El backend revalida rol, argumentos y pertenencia; no confía en el prompt.
- El backend manda como máximo 20 mensajes de historial (4000 caracteres por mensaje); el pod recorta al prompt. Si el pod rechaza el historial, reintenta con 6.
- Si un turno falla antes de guardar la respuesta, el mensaje de usuario se elimina para no dejar duplicados.
- Las propuestas expiran a los 10 minutos y se ejecutan una sola vez.
- Cada propuesta, confirmación, cancelación y error queda en `eventos_auditoria`.
- Cada mensaje guarda `metadata.resultados` con el JSON de las herramientas para que la UI muestre tablas y tarjetas sin parsear el texto.
- El chat público no usa este modo ni ve herramientas.

### Endpoints del agente

```http
GET  /api/asistente/identidad
GET  /api/asistente/conversaciones
POST /api/asistente/conversaciones          { tipo: "general" | ... }  // "postulaciones" queda solo para hilos antiguos
PATCH /api/asistente/conversaciones/:id/contexto
POST /api/asistente/conversaciones/:id/mensajes
POST /api/asistente/conversaciones/:id/acciones/:accionId/confirmar
POST /api/asistente/conversaciones/:id/acciones/:accionId/cancelar
DELETE /api/asistente/conversaciones/:id
```

## Endpoints

### Público

```http
POST /api/asistente/publico/chat
Content-Type: application/json

{ "mensaje": "¿Cómo postulo?", "historial": [] }
```

Sin sesión. Límites: 10 mensajes/minuto/IP y 40/día/IP.
Si se agota la cuota, el backend responde 429; el widget muestra el error.

### Interno

```http
POST /api/asistente/chat
Authorization: Bearer <token>
Content-Type: application/json

{
  "mensaje": "Resume la experiencia",
  "historial": [],
  "solicitudId": "20000000-0000-4000-8000-000000000003"
}
```

También acepta `candidatoId` para la ficha `/candidatos/:id`:

```json
{
  "mensaje": "¿Qué cargo tiene?",
  "historial": [],
  "candidatoId": "10000000-0000-4000-8000-000000000003"
}
```

- `solicitudId` es opcional; sin contexto, Salmi responde ayuda general del panel.
- Con `candidatoId`, el backend busca la última solicitud del candidato; si no
  existe, usa los datos básicos del candidato.
- El backend busca y autoriza el perfil; el pod sanitiza antes de llamar al LLM.
- El frontend solo comparte el id, nunca el CV ni el contexto crudo.

## Modos

| Modo | Contexto | Objetivo |
|---|---|---|
| Público | FAQ + vacantes + proceso | Orientar a postulantes |
| Interno | Perfil de la solicitud abierta | Resumir experiencia, brechas y preguntas |
| Interno candidato | Última solicitud o datos básicos del candidato | Resumir la persona desde `/candidatos/:id` |
| Interno general | Rol/página (sin perfil) | Ayuda de uso del panel |

## Manejo de errores

| Caso | Respuesta |
|---|---|
| Sin sesión en `/chat` | 401 |
| `solicitudId` inexistente | 404 |
| Body inválido o campo desconocido | 400 |
| Proveedor LLM caído | 503 “Asistente no disponible” |
| Rate limit público | 429; el widget muestra un fallback determinístico con enlaces útiles |
| Respuesta con recomendación de contratación | Se reemplaza por un fallback seguro |

## Configuración

Variables no sensibles en `k8s/asistente/configmap.yaml`.
Secretos en `aquachile-asistente-secrets`: `OPENCODE_API_KEY`,
`OPENROUTER_API_KEY` (respaldo opcional) y `ASISTENTE_INTERNAL_TOKEN`. El
backend solo recibe el token interno.

## Decisiones

- Sin OpenRouteService ni mapas en esta versión.
- Sin streaming en esta versión; se muestra “Salmi está pensando…”.
- Las conversaciones internas se persisten en `conversaciones` y `conversacion_mensajes`; el chat público mantiene el historial en `sessionStorage`.
- Sin RAG vectorial: FAQ pequeño con búsqueda por palabras clave.
- Sin decisiones de contratación: solo resumen, brechas y preguntas.
