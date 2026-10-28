# API — Backend e integración Microsoft 365

> **Estado:** propuesta de arquitectura.
> **Fecha:** 2026-10-28.
> **Objetivo:** definir qué tendrá la API propia del proyecto, qué responsabilidades asume, cómo consume Microsoft Graph y cómo se relaciona con el frontend, Postgres, el worker y la IA.
> **Documentos relacionados:** [`PRODUCTO_M365.md`](../docs/producto-m365/PRODUCTO_M365.md), [`MOTOR_INFORME_IA.md`](../docs/producto-m365/MOTOR_INFORME_IA.md), [`M365_REFERENCIA_TECNICA.md`](../docs/producto-m365/M365_REFERENCIA_TECNICA.md) y [`ACCESO_M365_AQUACHILE.md`](../docs/producto-m365/ACCESO_M365_AQUACHILE.md).

## 1. Qué es esta API

Es el **backend único del proyecto**. El frontend no habla con Supabase, SharePoint, Planner, Teams ni Microsoft Graph: habla solo con esta API.

La API:

- autentica usuarios y resuelve roles;
- aplica reglas de negocio;
- persiste en PostgreSQL;
- orquesta Microsoft Graph;
- encola trabajos largos en un worker;
- genera respuestas de IA (demo con modelo free);
- devuelve datos listos para la UI.

```
Frontend React / Teams tab
        │  HTTPS + JWT (Entra ID)
        ▼
┌──────────────────────────────────────────────┐
│  API propia (Go)                             │
│  ├─ Auth / roles / permisos                  │
│  ├─ Reglas de negocio                       │
│  ├─ PostgreSQL (fuente de verdad)            │
│  ├─ Outbox + Jobs                            │
│  └─ Microsoft Graph Client                   │
│         ├─ SharePoint                        │
│         ├─ Planner                           │
│         ├─ Teams                             │
│         └─ Exchange                          │
│                                              │
│  Worker separado: outbox, sync, IA, VTT      │
└──────────────────────────────────────────────┘
        │
        └─ LLM (OpenCode free en demo / OpenRouter en producción)
```

## 2. Lo que la API sí hace y lo que no

| Sí hace | No hace |
|---|---|
| Validar y persistir solicitudes, evaluaciones, documentos y eventos | No reemplaza a SharePoint como repositorio de archivos |
| Resolver el rol desde PostgreSQL | No confía en el rol que venga en el token o en el navegador |
| Crear carpetas, subir CVs y copiar plantillas en SharePoint | No expone tokens de Microsoft Graph al frontend |
| Crear y mover tareas de Planner | No promete webhooks de Planner (no existen en Graph) |
| Crear eventos de Teams y leer transcripciones | No analiza audio en vivo |
| Enviar correos por Exchange | No usa cuentas personales ni SMTP casero |
| Ejecutar IA con JSON schema y citas | No inventa evidencia ni aprueba informes sola |
| Encolar trabajos y reintentar | No deja que un request HTTP espere a Graph |

## 3. Componentes

### 3.1 API Go

- HTTP REST `/api/v1/...`.
- Autenticación con Entra ID (JWT validado con JWKS).
- Roles en PostgreSQL (`analista`, `evaluador`, `jefatura`, `admin`).
- Validación de entrada, límites de body, rate limit.
- Envelope `{ data, meta }` y errores `{ error: { code, message, details } }`.
- Idempotencia con `Idempotency-Key`.

### 3.2 Worker Go

- Lee `sync_outbox`.
- Llama a Microsoft Graph con reintentos y backoff.
- Procesa transcripciones VTT.
- Ejecuta el pipeline de IA.
- Actualiza Planner, Excel, correo y auditoría.
- Registra `jobs` y estados para la UI.

### 3.3 PostgreSQL

Fuente de verdad de:

- usuarios y roles;
- candidatos y postulaciones;
- solicitudes y evaluaciones;
- documentos (metadata, no bytes);
- reuniones y transcripciones;
- eventos de auditoría;
- notificaciones;
- `sync_outbox` y `jobs`.

### 3.4 Microsoft Graph Client

- Token cacheado (client credentials para app-only; delegado/OBO para acciones de usuario).
- Reintentos con `Retry-After` para `429/503`.
- `ETag`/`If-Match` en Planner.
- Upload sessions para archivos grandes.
- Paginación y delta.
- Logs con `request-id` de Graph.

### 3.5 LLM Client

Interfaz configurable por `LLM_MODE`:

| Modo | Uso |
|---|---|
| `opencode` | Demo/testeo con modelo free de OpenCode (**USD 0**) |
| `openrouter` | Producción con modelo pagado por token |
| `ollama` | Alternativa local gratis |
| `mock` | Pruebas/CI sin red |

La API no expone al frontend qué proveedor de IA usa.

## 4. Microsoft Graph: qué se conecta

| Servicio | Uso | Permiso aproximado | Tipo |
|---|---|---|---|
| Entra ID | SSO + perfil | `openid`, `profile`, `email`, `User.Read` | Delegado |
| SharePoint | Carpetas, CV, plantillas, Excel, Word | `Sites.Selected` (validar por endpoint) | Aplicación |
| SharePoint (fallback) | Subir/copiar si `Sites.Selected` no cubre | `Files.ReadWrite.All` o `Sites.ReadWrite.All` | Aplicación |
| Planner | Tareas y 4 estados | `Tasks.ReadWrite.All` | Aplicación |
| Teams | Crear evento con reunión online | `Calendars.ReadWrite` | Aplicación |
| Teams | Leer transcripción VTT | `OnlineMeetingTranscript.Read.All` + application access policy | Aplicación |
| Excel | Escribir rangos del informe | `Files.ReadWrite` | **Delegado** |
| Exchange | Enviar informe al analista | `Mail.Send` + application access policy | Aplicación |

Reglas ya verificadas:

- **Excel no acepta app-only para escribir rangos.** Usar OBO delegado o edición server-side del `.xlsx`.
- **Planner no tiene change notifications** ni delta de tareas en v1.0; sync por polling o Power Automate.
- **Planner Premium no está en Graph.**
- **Teams transcripts** requieren reunión asociada a evento de calendario, política de transcripción y *application access policy*.
- **SharePoint app-only** puede requerir `Files.ReadWrite.All`/`Sites.ReadWrite.All`; validar `Sites.Selected` en sandbox.

## 5. Endpoints previstos (v1)

### Público

| Método | Ruta | Uso |
|---|---|---|
| POST | `/api/v1/public/postulaciones` | Formulario público + CV (multipart) |
| GET | `/api/v1/public/familias` | Catálogo de 14 familias |
| GET | `/healthz` | Liveness |
| GET | `/readyz` | DB/Storage/Graph |

### Sesión y triaje

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/v1/me` | Perfil + rol + permisos |
| GET | `/api/v1/postulaciones` | Listado de triaje |
| POST | `/api/v1/postulaciones/{id}/aceptar` | Crea solicitud |
| POST | `/api/v1/postulaciones/{id}/rechazar` | Rechaza con motivo |

### Solicitudes y evaluación

| Método | Ruta | Uso |
|---|---|---|
| GET/POST | `/api/v1/solicitudes` | Listar / crear |
| GET/PATCH/DELETE | `/api/v1/solicitudes/{id}` | Detalle / editar / borrar lógico |
| POST | `/api/v1/solicitudes/{id}/transicion` | Máquina de estados |
| GET/PUT | `/api/v1/solicitudes/{id}/evaluacion` | Borrador |
| POST | `/api/v1/solicitudes/{id}/evaluacion/aprobar` | Aprobar y enviar |
| GET | `/api/v1/solicitudes/export.csv` | CSV seguro |

### Documentos

| Método | Ruta | Uso |
|---|---|---|
| GET/POST | `/api/v1/solicitudes/{id}/documentos` | Listar / subir |
| GET | `/api/v1/documentos/{id}/download` | URL firmada o stream |
| DELETE | `/api/v1/documentos/{id}` | Borrado lógico / TTL |

### Métricas, auditoría y notificaciones

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/v1/metricas` | Agregados reales |
| GET | `/api/v1/eventos` | Auditoría |
| GET | `/api/v1/notificaciones` | Propias |
| POST | `/api/v1/notificaciones/{id}/leer` | Marcar leída |
| POST | `/api/v1/notificaciones/leer-todas` | Marcar todas |

### Integración M365

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/v1/integrations/m365/status` | Estado de conexión |
| POST | `/api/v1/integrations/m365/provision` | Carpeta + CV + plantillas + Planner |
| POST | `/api/v1/integrations/m365/meeting` | Crear evento Teams |
| POST | `/api/v1/integrations/m365/transcript/process` | Procesar VTT |
| POST | `/api/v1/integrations/m365/mail` | Enviar correo |
| GET | `/api/v1/jobs/{id}` | Estado de trabajo |
| POST | `/api/v1/jobs/{id}/retry` | Reintentar |

### Administración

| Método | Ruta | Uso |
|---|---|---|
| GET/POST | `/api/v1/usuarios` | Listar / invitar |
| PATCH | `/api/v1/usuarios/{id}` | Rol / activo |
| GET | `/api/v1/catalogos` | Familias, estados, reclutadores, ubicaciones |
| POST | `/api/v1/admin/purga` | TTL / anonimización |

## 6. Patrón asíncrono

Las operaciones que dependen de Graph o IA no se ejecutan dentro del request:

```
POST /api/v1/solicitudes
→ 201/202 { data: { id, jobId } }

Worker:
  crear carpeta
  subir CV
  copiar plantillas
  crear tarea Planner
  enviar notificación

GET /api/v1/jobs/{jobId}
→ { estado: PENDIENTE|EN_PROCESO|OK|ERROR, pasos: [...] }
```

Ventajas:

- La UI no se bloquea.
- Graph puede tardar, dar `429` o fallar sin romper el request.
- Los reintentos son controlados.
- La UI muestra “sincronizando” y luego “listo”.

## 7. Autenticación y seguridad

- **Entra ID SSO** para usuarios.
- JWT validado con JWKS; el rol se lee de PostgreSQL.
- Sin tokens de Graph en el navegador.
- App registration propiedad de AquaChile; el servidor la opera.
- Secretos en variables de entorno o vault; nunca en git.
- Permisos mínimos y *application access policies* para Teams y correo.
- CORS restringido al dominio del frontend.
- Rate limit en endpoints públicos y de login.
- Límites de tamaño de body y archivos.
- Logs con `request-id`, sin PII ni transcripciones completas.
- Backups, monitoreo, TLS y rotación de secretos.
- Datos reales solo en un entorno aprobado por AquaChile (no en el servidor personal de demo).

## 8. Datos y modelo

Tablas principales:

- `usuarios` (rol, `entra_oid`, `entra_tid`, activo).
- `workspaces_microsoft` (tenant, site, drive, plan, buzón, buckets).
- `candidatos`.
- `postulaciones_publicas`.
- `solicitudes_evaluacion`.
- `evaluaciones`.
- `documentos` (metadata + IDs de SharePoint).
- `reuniones` (meeting ID, transcript ID, estado).
- `eventos` (auditoría inmutable).
- `notificaciones`.
- `sync_outbox` (cola de operaciones).
- `jobs` (estado de trabajos largos).

Los archivos viven en SharePoint; PostgreSQL guarda metadata e IDs.

## 9. Ambientes

| Ambiente | Uso | Datos |
|---|---|---|
| Local | Desarrollo | Sintéticos |
| Trial M365 Business Premium | Validar Graph, Conditional Access, Defender, Purview | Sintéticos |
| Sandbox AquaChile | Validar sitio/plan/buzón reales de prueba | Controlados / anonimizados |
| Producción | Operación real | Reales, con contrato y revisión de seguridad |

Reglas:

- Nada hardcodeado: tenant, site, drive, plan y buzón se configuran en `workspaces_microsoft`.
- `LLM_MODE=opencode` solo en demo/testeo.
- Producción con proveedor de IA pagado y ZDR.
- El trial se cancela o se baja a 1 licencia Basic; confirmar términos con Microsoft.

## 10. IA en demo: OpenCode free

Para testeo y demo:

```
LLM_MODE=opencode
OPENCODE_URL=http://127.0.0.1:4096
OPENCODE_TOKEN=...
OPENCODE_MODEL=opencode/mimo-v2.6-flash-free
```

La API/worker llama a OpenCode:

```
POST /api/experimental/generate/text
{ "prompt": "...", "model": { ... } }
```

Consideraciones:

- Es una ruta **experimental** de OpenCode.
- Solo devuelve texto; el JSON se valida en Go.
- El prompt incluye system prompt/skill, contexto y VTT.
- Datos sintéticos; sin PII real.
- Rate limits: cola, timeout, reintentos limitados y fallback a `mock`.
- Si falla, la demo muestra “IA no disponible” y permite completar manual.

Para producción solo cambia:

```
LLM_MODE=openrouter
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=xiaomi/mimo-v2.6-flash
```

El contrato de la API no cambia.

## 11. Stack y estructura propuesta

- Go 1.25+.
- Router `net/http` o `chi`.
- `pgx/v5` para PostgreSQL.
- `google/uuid`.
- JWT/JWKS para Entra ID.
- Cliente Graph propio o SDK oficial.
- `slog` para logs estructurados.
- Docker + reverse proxy (Caddy/Traefik).
- `openapi.yaml` como contrato.
- Cliente TypeScript generado para el frontend.

```
api/
├── cmd/api/
├── cmd/worker/
├── internal/auth/
├── internal/domain/
├── internal/store/
├── internal/graph/
├── internal/jobs/
├── internal/llm/
├── internal/api/
├── migrations/
├── openapi.yaml
├── Dockerfile
└── README.md
```

## 12. Coordinación con el frontend

1. Congelar `openapi.yaml` antes de que el equipo programe la UI.
2. Generar el cliente TypeScript desde el contrato.
3. Entregar un **mock server** con los mismos endpoints.
4. El frontend nunca llama a Graph ni a Supabase.
5. Si el compañero limpia el repo y deja solo diseño, esta API queda como backend oficial.
6. No mantener dos backends escribiendo la misma base.

## 13. Fases

| Fase | Entregable |
|---|---|
| 0 | OpenAPI v1 + esqueleto + Docker + healthchecks + auth |
| 1 | Postulaciones, triaje, solicitudes, bandeja, métricas |
| 2 | Documentos + SharePoint + Planner + Teams + Exchange |
| 3 | Evaluación, aprobación, cierre, auditoría, notificaciones |
| 4 | Motor IA: VTT → JSON → Excel + jobs |
| 5 | Piloto, hardening, monitoreo y despliegue |

## 14. Decisiones pendientes

1. ¿La API se implementa en Go reutilizando el backend actual o desde cero?
2. ¿Repo separado (`aquachile-api`) o carpeta `api/` en el repo actual?
3. ¿Postgres se queda en Supabase o se migra a otro proveedor?
4. ¿Entra ID como identidad definitiva o Supabase Auth como fallback?
5. ¿Excel con OBO delegado o edición server-side del `.xlsx`?
6. ¿El asistente de entrevista se queda como pre-entrevista o se evalúa Copilot en el futuro?
7. ¿Hosting de producción: servidor propio, Azure o infraestructura de AquaChile?

## 15. Referencias

- [`docs/producto-m365/PRODUCTO_M365.md`](../docs/producto-m365/PRODUCTO_M365.md)
- [`docs/producto-m365/MOTOR_INFORME_IA.md`](../docs/producto-m365/MOTOR_INFORME_IA.md)
- [`docs/producto-m365/M365_REFERENCIA_TECNICA.md`](../docs/producto-m365/M365_REFERENCIA_TECNICA.md)
- [`docs/producto-m365/ACCESO_M365_AQUACHILE.md`](../docs/producto-m365/ACCESO_M365_AQUACHILE.md)
- [`docs/backend/REQUERIMIENTOS_MVP.md`](../docs/backend/REQUERIMIENTOS_MVP.md)
- [Microsoft Graph — Permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)
- [OpenCode API](https://opencode.ai/v2/docs/api)
