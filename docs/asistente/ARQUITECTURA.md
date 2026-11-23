# Asistente Salmi — arquitectura

> Estado: implementación inicial (F1–F5). Datos de demostración.

## Tres superficies

| Superficie | Dónde | Qué responde | Contexto que usa |
|---|---|---|---|
| Salmi público | Landing y páginas públicas | Cargos, empresa, áreas y proceso de postulación | FAQ pública + vacantes publicadas |
| Asistente general | `/asistente` (pestaña General) | Consola interna, roles, estados, documentos y proceso | `CONOCIMIENTO_PANEL`; sin datos de candidatos |
| Asistente con contexto | `/asistente` (pestaña Con contexto) | CV, carpeta de SharePoint, brechas y entrevista | Perfil autorizado y sanitizado de la solicitud |

El pod elige el prompt según `modo` y la presencia de `perfil`; el backend no
necesita un contrato nuevo. Una conversación `general` no envía perfil; una
conversación de solicitud o candidato sí.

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
  ├── OpenRouter: Gemma → Dots3 (respaldo)
  └── valida salida
        │
        ▼
OpenCode Go / OpenRouter
```

- El pod **no** tiene `DATABASE_URL` ni acceso a Supabase.
- El navegador **nunca** envía el CV ni el contexto crudo: solo ids.
- El backend resuelve el perfil con la misma autorización que `GET /api/solicitudes/:id`.
- El pod no ejecuta herramientas: solo devuelve texto.
- **Limitación actual:** el CV del asistente es un fixture sintético
  (`backend/src/modules/asistente/cvDemo.ts`). La subida real de CVs y la
  integración con SharePoint están documentadas en
  [`docs/arquitectura/DOCUMENTOS_Y_SHAREPOINT.md`](../arquitectura/DOCUMENTOS_Y_SHAREPOINT.md).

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
x-usuario-id: <uuid>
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
| Proveedor LLM caído | 503; el widget muestra un fallback determinístico |
| Respuesta con recomendación de contratación | Se reemplaza por un fallback seguro |

## Configuración

Variables no sensibles en `k8s/asistente/configmap.yaml`.
Secretos en `aquachile-asistente-secrets`: `OPENROUTER_API_KEY` y
`ASISTENTE_INTERNAL_TOKEN`. El backend solo recibe el token interno.

## Decisiones

- Sin OpenRouteService ni mapas en esta versión.
- Sin streaming en el MVP; se muestra “Salmi está pensando…”.
- Sin persistencia de conversaciones en el servidor; el historial vive en `sessionStorage`.
- Sin RAG vectorial: FAQ pequeño con búsqueda por palabras clave.
- Sin decisiones de contratación: solo resumen, brechas y preguntas.
