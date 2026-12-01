<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">Backend · AquaChile</h1>

<p align="center">
  API REST en Express + TypeScript para reclutamiento, evaluación psicolaboral, documentos y asistente Salmi.
</p>

---

## 1. Responsabilidad

El backend es la única capa que habla con PostgreSQL/Supabase. El frontend consume rutas relativas `/api` y no accede a la base ni a servicios externos.

- Resuelve la sesión de validación y el rol.
- Valida permisos por rol y pertenencia en cada ruta interna.
- Persiste candidatos, solicitudes, evaluaciones, postulaciones y documentos.
- Gestiona requisiciones, catálogos, perfiles de cargo y portal de empleo.
- Expone el expediente consolidado y el acceso tokenizado del candidato.
- Encola y envía correos transaccionales con Brevo.
- Extrae texto de CV, entrevistas e informes para el asistente.
- Calcula indicadores para el dashboard y las estadísticas.
- Lee y escribe Planner, SharePoint, Teams y Exchange mediante Microsoft Graph.
- Actúa como proxy autorizado del pod interno de Salmi.

## 2. Stack

| Componente | Tecnología |
|---|---|
| Runtime | Node.js 22 o superior |
| Framework | Express 5 |
| Lenguaje | TypeScript |
| Validación | Zod |
| Base de datos | PostgreSQL en Supabase (`pg`) |
| Pruebas | Vitest + Supertest |
| Seguridad | Helmet, CORS restringido, rate limiting y límite de body |
| Build | Bun 1.4 (instalación y compilación) |

## 3. Estructura

```text
backend/
├── src/
│   ├── app.ts                  Aplicación Express y montaje de rutas
│   ├── server.ts               Arranque HTTP
│   ├── config.ts               Variables de entorno validadas con Zod
│   ├── db.ts                   Pool de PostgreSQL y TLS
│   ├── catalogos.ts            Roles, estados, familias y resultados
│   ├── errores.ts              Errores HTTP y manejador central
│   ├── middleware/             Sesión, permisos y limitadores
│   ├── modules/                Un módulo por dominio
│   └── test/fakes.ts           Repositorios en memoria para pruebas
├── certs/                      CA de Supabase para TLS
└── package.json
```

Cada módulo separa `routes`, `controller`, `service`, `repository` y `model`. Los repositorios se inyectan en `crearApp`, lo que permite probar la API sin base de datos.

## 4. Módulos

| Módulo | Responsabilidad |
|---|---|
| `auth` / `usuarios` | Login de validación, usuarios y roles. |
| `candidatos` | Registro, edición, búsqueda y expediente. |
| `solicitudes` | Creación, asignación, estados, agenda, cierre y documentos. |
| `evaluaciones` | Resultado, observaciones y scorecard. |
| `postulaciones` | Formulario público, triaje, aceptación/rechazo y acceso del candidato. |
| `documentos` | Metadatos, descarga autenticada y extracción de texto. |
| `dashboard` / `estadisticas` | Indicadores operativos y agregados. |
| `s1` | Plantas, familias, cargos, perfiles, requisiciones y portal de empleo. |
| `m365` | Graph, Planner, SharePoint, Teams, transcripciones e informes. |
| `notificaciones` | Cola de correo, plantillas, avisos y webhooks de Brevo. |
| `auditoria` / `expediente` | Timeline, trazabilidad y vista consolidada. |
| `portal` | Acceso tokenizado del candidato y solicitudes de derechos. |
| `asistente` | Conversaciones, herramientas, propuestas y confirmaciones de Salmi. |

## 5. API

La documentación interactiva está en `/api/docs` (Swagger UI) y la especificación en `/api/openapi.json`. No requiere sesión.

| Grupo | Rutas principales |
|---|---|
| Salud | `GET /api/salud`, `GET /api/salud/ready` |
| Auth y usuarios | `POST /api/auth/login`, `GET /api/usuarios` |
| Candidatos | `GET/POST /api/candidatos`, `GET /api/candidatos/:id`, `GET /api/candidatos/:id/expediente` |
| Solicitudes | `GET/POST /api/solicitudes`, `PUT /api/solicitudes/:id`, `PATCH /api/solicitudes/:id/estado`, `/planner`, `/entrevista`, `/contactar` |
| Evaluaciones | `GET/POST /api/evaluaciones`, `PUT /api/evaluaciones/:id` |
| Documentos | `GET /api/solicitudes/:id/documentos`, `PUT /api/solicitudes/:id/documentos/:tipo`, `GET /api/documentos/:id/download` |
| Postulaciones | `POST /api/public/postulaciones`, `GET /api/postulaciones`, `PATCH /api/postulaciones/:id/aceptar`, `/rechazar`, `POST /api/postulaciones/:id/acceso` |
| S1 y empleo | `GET /api/catalogos`, `GET/POST /api/perfiles`, `GET/POST /api/requisiciones`, `GET /api/public/empleos` |
| Portal | `GET /api/public/mi-postulacion/:token`, `POST /api/public/mi-postulacion/:token/derechos` |
| Notificaciones | `GET /api/notificaciones`, `POST /api/notificaciones/:id/reenviar`, `GET /api/avisos` |
| Dashboard | `GET /api/dashboard`, `GET /api/estadisticas` |
| Microsoft 365 | `GET /api/m365/estado`, `PUT /api/m365/workspace`, `POST /api/m365/solicitudes/:id/*` |
| Asistente | `POST /api/asistente/publico/chat`, `POST /api/asistente/chat`, `GET /api/asistente/identidad`, conversaciones y acciones |
| Webhooks | `POST /api/webhooks/graph`, `POST /api/webhooks/brevo` |

El contrato completo, con esquemas, ejemplos y códigos de error, está en Swagger. El esquema `sessionHeader` documenta la cabecera temporal `x-usuario-id`; `bearerAuth` queda reservado para la futura autenticación JWT.

## 6. Sesión y permisos

La autenticación es de validación:

1. `POST /api/auth/login` recibe un correo y busca al usuario en `usuarios`.
2. El frontend guarda el usuario y envía su UUID en la cabecera `x-usuario-id`.
3. `cargarSesion` valida el UUID y carga el usuario; `exigirRol` restringe la ruta.

No hay contraseña, JWT, expiración ni refresh. Es el bloqueador de producción más importante y no debe usarse con datos reales.

| Rol | Alcance |
|---|---|
| `admin` | Operación completa y configuración. |
| `analista` | Postulaciones, candidatos, solicitudes y triaje. |
| `evaluador` | Solo las solicitudes asignadas y sus evaluaciones. |
| `jefatura` | Sus requisiciones, seguimiento, métricas y perfiles de cargo. |

## 7. Variables de entorno

El backend carga `backend/.env` con `dotenv`. No subir ese archivo al repositorio.

| Variable | Obligatoria | Uso |
|---|---|---|
| `NODE_ENV` | No | `development`, `test` o `production`. |
| `PORT` | No | Puerto HTTP. Por defecto `3000`. |
| `DATABASE_URL` | En producción | Cadena PostgreSQL de Supabase con `sslmode=require`. |
| `CORS_ORIGIN` | No | Orígenes permitidos separados por coma. En producción el frontend y la API comparten dominio. |
| `TRUST_PROXY` | No | IP/CIDR de proxies autorizados. No acepta número de saltos ni `0.0.0.0/0`. |
| `ASISTENTE_URL` | No | URL interna del pod de Salmi. Si queda vacía, se usa un fallback local. |
| `ASISTENTE_INTERNAL_TOKEN` | Si hay `ASISTENTE_URL` en producción | Token compartido entre API y asistente. |
| `ASISTENTE_TIMEOUT_MS` | No | Timeout de la llamada al asistente. Por defecto `60000`. |
| `AZURE_TENANT_ID` | En producción | Tenant ID de la app registration de Microsoft Graph. |
| `AZURE_CLIENT_ID` | En producción | Client ID de la app registration. |
| `AZURE_CLIENT_SECRET` | En producción | Client secret; no se guarda en la base ni se expone al frontend. |
| `GRAPH_WEBHOOK_URL` | No | URL pública del webhook de Graph. Por defecto `CORS_ORIGIN/api/webhooks/graph`. |
| `GRAPH_WEBHOOK_CLIENT_STATE` | No | Secreto compartido con la suscripción de Graph. |
| `BREVO_API_KEY` | No | API key de Brevo. Sin ella el correo solo se registra en logs. |
| `BREVO_DOMINIO` | No | Dominio autenticado en Brevo para los alias de envío. |
| `MAIL_REPLY_TO` | No | Buzón real que recibe respuestas y el formulario de soporte. |
| `MAIL_ORGANIZADOR` | No | Buzón que figura como `ORGANIZER` del `.ics`. Si falta, usa `MAIL_REPLY_TO`. |
| `MAIL_MAX_DIARIO` | No | Tope de envíos por día. Por defecto `280`. |
| `BREVO_WEBHOOK_TOKEN` | No | Token que Brevo envía en la URL del webhook. |
| `MAIL_TIMEOUT_MS` | No | Timeout de la llamada HTTP a Brevo. Por defecto `10000`. |

El remitente de Exchange (`sender_email`) se configura por workspace desde `/m365`; no es una variable de entorno.

El arranque falla con un mensaje explícito si una variable obligatoria falta o tiene formato inválido.

## 8. Workers y colas

Los workers corren dentro del proceso de la API:

- **Outbox:** cada 5 s crea carpetas `Año/Mes/Nombre - Cargo` y tareas de Planner.
- **Correo:** cada 15 s procesa la cola de Brevo con prioridad para entrevistas y soporte.
- **Sync:** cada 60 s refleja buckets de Planner y avanza el delta de SharePoint.
- **Entrevistas:** cada 5 min busca transcripciones nuevas, las procesa con Salmi y escribe `Informe - Nombre.xlsx` en la carpeta.
- **Reconciliación:** cada 5 min crea carpetas y tareas faltantes y mueve carpetas antiguas a la estructura `Año/Mes`.

Correo y outbox usan bloqueo (`FOR UPDATE SKIP LOCKED`). Con más de una réplica, las suscripciones Graph, transcripciones, informes IA y reconciliación requieren liderazgo único.

## 9. Integraciones

- **Microsoft 365:** Graph app-only para Planner, SharePoint, Teams y Exchange. Es opcional; si el workspace no está configurado, el flujo local sigue funcionando.
- **Google Calendar:** se integra desde el navegador con Google Identity Services. El backend recibe y persiste el enlace y el ID del evento del organizador mediante `PUT /api/solicitudes/:id`.
- **Brevo:** correo transaccional por HTTP, con cola, deduplicación, límite diario y webhook de rebotes y quejas.
- **Asistente Salmi:** cliente HTTP interno con token compartido. El pod no tiene acceso a la base.

## 10. Base de datos

El esquema versionado vive en `supabase/migrations/` y los datos sintéticos en `supabase/seed.sql`. RLS está habilitado sin políticas: la Data API de Supabase queda denegada y solo accede el backend con su conexión Postgres.

El detalle de tablas, migraciones y comandos está en [supabase/README.md](../supabase/README.md).

## 11. Pruebas

```bash
bun --filter backend test
bun --filter backend test:coverage
bun --filter backend build
```

Estado al 2026-12-01: **42 archivos y 296 pruebas en verde**, con **86,5% de líneas** cubiertas. La suite usa repositorios en memoria y Supertest; no necesita base de datos ni servicios externos.

Cubre salud, configuración, sesión y permisos, candidatos, solicitudes, evaluaciones, postulaciones, documentos, dashboard, paginación, rate limiting, contrato del asistente, cliente Graph, notificaciones, requisiciones, expediente y portal del candidato.

## 12. Notas de producción

- Reemplazar la sesión de validación por SSO o JWT firmado.
- Mover el rate limiting a un store compartido (Redis o gateway).
- Definir liderazgo único para workers.
- Persistir Google Calendar en el servidor.
- Agregar observabilidad: latencia, 429, cola de correo, conexiones a Supabase y consumo del LLM.
- No usar datos personales reales hasta resolver retención, borrado, RLS y proveedor de IA con garantías.

## Documentación relacionada

- [Operación y despliegue](../docs/OPERACION.md)
- [Frontend](../frontend/README.md)
- [Asistente](../asistente/README.md)
- [Base de datos](../supabase/README.md)
- [README principal](../README.md)
