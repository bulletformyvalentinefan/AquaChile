<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">Backend · AquaChile</h1>

<p align="center">
  API REST en Express + TypeScript para reclutamiento, evaluaciones psicolaborales, documentos y asistente Salmi.
</p>

---

## Visión general

El backend es la única capa que habla con PostgreSQL/Supabase. El frontend consume rutas relativas `/api` y no accede a la base de datos ni a servicios externos.

- Resuelve la sesión de validación y el rol.
- Valida permisos por rol en cada ruta interna.
- Persiste candidatos, solicitudes, evaluaciones, postulaciones y documentos.
- Gestiona requisiciones, catálogos, perfiles de cargo y el portal de empleo.
- Expone el expediente consolidado y el acceso tokenizado del candidato.
- Encola y envía correos transaccionales por HTTP con Brevo o los registra en logs.
- Extrae texto de CV, entrevistas e informes para el asistente.
- Expone indicadores calculados en SQL para el dashboard.
- Lee y escribe Planner, SharePoint, Teams y Exchange desde Microsoft Graph, cuando el workspace está configurado.
- Actúa como proxy autorizado del pod interno de Salmi.

## Stack

| Componente | Tecnología |
|---|---|
| Runtime | Node.js 22 o superior |
| Framework | Express 5 |
| Lenguaje | TypeScript |
| Validación | Zod |
| Base de datos | PostgreSQL en Supabase (`pg`) |
| Pruebas | Vitest + Supertest |
| Seguridad | Helmet, CORS restringido, rate limiting y límite de body |

## Estructura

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
│   │   ├── auth/
│   │   ├── usuarios/
│   │   ├── candidatos/
│   │   ├── solicitudes/
│   │   ├── evaluaciones/
│   │   ├── postulaciones/
│   │   ├── documentos/
│   │   ├── dashboard/
│   │   ├── estadisticas/
│   │   ├── m365/
│   │   ├── notificaciones/
│   │   ├── s1/
│   │   ├── auditoria/
│   │   ├── expediente/
│   │   ├── portal/
│   │   └── asistente/
│   └── test/fakes.ts           Repositorios en memoria para pruebas
├── certs/                      CA de Supabase para TLS
└── package.json
```

Cada módulo separa `routes`, `controller`, `service`, `repository` y `model`. Los repositorios se inyectan en `crearApp`, lo que permite probar la API sin base de datos.

## Ejecución

Desde la raíz del repositorio:

```bash
bun install
bun --filter backend dev
```

La API queda en `http://localhost:3000`. El frontend de Vite redirige `/api` a ese puerto.

Comandos útiles:

```bash
bun --filter backend test
bun --filter backend typecheck
bun --filter backend build
node scripts/limpiar-sharepoint.mjs          # dry-run + manifiesto
node scripts/crear-usuario.mjs --correo admin@empresa.cl --nombre "Admin" --rol admin
node scripts/limpiar-demo.mjs                # dry-run de limpieza de datos demo
node scripts/backfill-cv-texto.ts            # rellena cv_texto desde SharePoint
```

## Variables de entorno

El backend carga `backend/.env` con `dotenv`. No subir ese archivo al repositorio.

| Variable | Obligatoria | Uso |
|---|---|---|
| `NODE_ENV` | No | `development`, `test` o `production`. |
| `PORT` | No | Puerto HTTP. Por defecto `3000`. |
| `DATABASE_URL` | En producción | Cadena PostgreSQL de Supabase con `sslmode=require`. |
| `CORS_ORIGIN` | No | Orígenes permitidos separados por coma. En producción el frontend y la API comparten dominio. |
| `TRUST_PROXY` | No | IP/CIDR de proxies autorizados. No acepta número de saltos ni `0.0.0.0/0`. |
| `ASISTENTE_URL` | No | URL interna del pod de Salmi. Si queda vacía, se usa el fallback local. |
| `ASISTENTE_INTERNAL_TOKEN` | Si hay `ASISTENTE_URL` en producción | Token compartido entre API y asistente. |
| `ASISTENTE_TIMEOUT_MS` | No | Timeout de la llamada al asistente. Por defecto `60000`. |
| `AZURE_TENANT_ID` | En producción | Directory (tenant) ID de la app registration de Microsoft Graph. |
| `AZURE_CLIENT_ID` | En producción | Application (client) ID de la app registration. |
| `AZURE_CLIENT_SECRET` | En producción | Client secret; no se guarda en la base ni se expone al frontend. |
| `GRAPH_WEBHOOK_URL` | No | URL pública del webhook de Graph. Por defecto `CORS_ORIGIN/api/webhooks/graph`. |
| `GRAPH_WEBHOOK_CLIENT_STATE` | No | Secreto compartido con la suscripción de Graph. Por defecto se deriva de `AZURE_TENANT_ID` y `AZURE_CLIENT_SECRET`. |

El remitente de Exchange (`sender_email`) se configura por workspace desde `/m365`; no es una variable de entorno.

| Variable | Obligatoria | Uso |
|---|---|---|
| `BREVO_API_KEY` | No | API key de Brevo (Transactional → SMTP & API). Sin ella el correo se registra en logs. |
| `BREVO_DOMINIO` | No | Dominio autenticado en Brevo del que salen los alias (`entrevistas@`, `documentacion@`, `soporte@`, `postulaciones@`). |
| `MAIL_REPLY_TO` | No | Buzón real que recibe las respuestas y el formulario público de soporte. |
| `MAIL_ORGANIZADOR` | No | Buzón real que figura como `ORGANIZER` del `.ics` y recibe los RSVP. Si falta, usa `MAIL_REPLY_TO`. |
| `MAIL_MAX_DIARIO` | No | Tope de envíos por día para no agotar los 300 créditos del plan free. Por defecto `280`. |
| `BREVO_WEBHOOK_TOKEN` | No | Token que Brevo debe enviar en la URL del webhook (`/api/webhooks/brevo?token=…`). Sin él el webhook responde 503. |
| `MAIL_TIMEOUT_MS` | No | Timeout de la llamada HTTP a Brevo. Por defecto `10000`. |

Los correos de entrevista llevan un archivo `invitacion.ics` (RFC 5545) con `UID` por solicitud y `SEQUENCE` incremental; Gmail y Outlook lo muestran como invitación de calendario. El formulario público es `POST /api/public/soporte`.

Flujos y endpoints nuevos:

| Endpoint | Uso |
|---|---|
| `PATCH /api/solicitudes/:id/confirmacion` | Registra la respuesta del candidato (`pendiente`, `confirmada`, `rechazada`, `reagendar`). |
| `POST /api/solicitudes/:id/solicitar-datos` | Pide antecedentes extra al candidato desde `documentacion@`. |
| `POST /api/webhooks/brevo?token=…` | Eventos de Brevo: entrega, rebote, queja; bloquea correos rebotados. |
| `GET /api/notificaciones/resumen` | Totales de los últimos 30 días para el panel. |

La cola deduplica por `clave` (por ejemplo `v3` de una invitación), respeta `MAIL_MAX_DIARIO` y prioriza entrevistas y soporte.

Google Calendar se integra desde el navegador con Google Identity Services y la API REST de Calendar. El backend no guarda tokens: recibe y persiste el enlace y el ID del evento del organizador mediante `PUT /api/solicitudes/:id` (`calendarEventUrl`, `googleEventId`). El build del frontend necesita `VITE_GOOGLE_CALENDAR_CLIENT_ID`; sin esa variable la conexión queda deshabilitada.

El arranque falla con un mensaje explícito si una variable obligatoria falta o tiene formato inválido.

## Sesión y permisos

La autenticación usa correo y contraseña:

1. `POST /api/auth/login` recibe correo y contraseña, valida el hash scrypt y devuelve `{ usuario, token }`.
2. El frontend guarda el usuario y el token, y envía `Authorization: Bearer <token>`.
3. `cargarSesion` verifica la firma y expiración (12 h), y carga el usuario; `exigirRol` restringe la ruta.
4. `x-usuario-id` se acepta solo cuando `NODE_ENV` no es producción (tests y scripts locales).

Los usuarios se crean con `node scripts/crear-usuario.mjs --correo ... --nombre ... --rol ...`.

Límites vigentes: login 30/15 min por IP; públicos 30/min por IP; asistente público 10/min y 40/día por IP; asistente interno 20/min y 200/día por usuario. Son contadores en memoria por pod.

| Rol | Alcance |
|---|---|
| `admin` | Operación completa. |
| `analista` | Postulaciones, candidatos y solicitudes. |
| `evaluador` | Evaluaciones y transiciones de estado. |
| `jefatura` | Consulta y seguimiento. |

## Documentación interactiva

Swagger UI está en `/api/docs` y la especificación en `/api/openapi.json`. No requiere sesión. El esquema `bearerAuth` documenta el token de `/api/auth/login`; `sessionHeader` queda para desarrollo y tests.

## Endpoints

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/docs` | Público | Swagger UI con la especificación de la API. |
| GET | `/api/openapi.json` | Público | Especificación OpenAPI 3.0. |
| GET | `/api/salud` | Público | Liveness del proceso. |
| GET | `/api/salud/ready` | Público | Readiness de la base de datos. |
| POST | `/api/auth/login` | Público | Login por correo. |
| GET | `/api/usuarios?rol=` | Sesión | Lista usuarios, opcionalmente por rol. |
| GET | `/api/candidatos` | Admin, analista | Lista y busca candidatos. |
| GET | `/api/candidatos/:id` | Admin, analista | Obtiene un candidato. |
| POST | `/api/candidatos` | Admin, analista | Crea un candidato. |
| PUT | `/api/candidatos/:id` | Admin, analista | Actualiza un candidato. |
| GET | `/api/solicitudes` | Sesión | Lista con filtros y paginación. |
| GET | `/api/solicitudes/:id` | Sesión | Detalle de una solicitud. |
| POST | `/api/solicitudes` | Admin, analista | Crea una solicitud. |
| PUT | `/api/solicitudes/:id` | Admin, analista | Actualiza responsable, observaciones y el evento de Google del organizador (`organizadorGoogleEventUrl`, `organizadorGoogleEventId`). |
| PATCH | `/api/solicitudes/:id/estado` | Admin, evaluador | Cambia el estado de la solicitud. |
| PATCH | `/api/solicitudes/:id/planner` | Admin, analista, evaluador | Mueve la etapa del Planner. |
| PATCH | `/api/solicitudes/:id/entrevista` | Admin, analista, evaluador | Guarda entrevista de Google Calendar o Planner local y notifica. |
| DELETE | `/api/solicitudes/:id/entrevista` | Admin, analista | Cancela la entrevista y envía el `.ics` de cancelación. |
| POST | `/api/solicitudes/:id/contactar` | Admin, analista | Envía un mensaje libre al postulante. |
| GET | `/api/evaluaciones` | Sesión | Lista evaluaciones. |
| GET | `/api/evaluaciones/:id` | Sesión | Obtiene una evaluación. |
| POST | `/api/evaluaciones` | Admin, evaluador | Registra una evaluación. |
| PUT | `/api/evaluaciones/:id` | Admin, evaluador | Actualiza una evaluación. |
| GET | `/api/solicitudes/:id/documentos` | Sesión | Lista documentos de una solicitud. |
| PUT | `/api/solicitudes/:id/documentos/:tipo` | Admin, analista, evaluador | Sube CV, entrevista o informe (máx. 5 MB). |
| GET | `/api/documentos/:id/download` | Sesión | Descarga autenticada: binario desde Graph con `Content-Disposition`; redirige solo si el documento antiguo no tiene `item_id`. |
| POST | `/api/public/postulaciones` | Público | Formulario público con rate limit y honeypot. |
| GET | `/api/postulaciones` | Sesión | Lista postulaciones pendientes. |
| PATCH | `/api/postulaciones/:id/aceptar` | Admin, analista | Acepta y convierte en candidato/solicitud. |
| PATCH | `/api/postulaciones/:id/rechazar` | Admin, analista | Rechaza una postulación con motivo. |
| POST | `/api/postulaciones/:id/acceso` | Admin, analista | Genera un token para el portal del candidato. |
| GET | `/api/candidatos/:id/expediente` | Sesión | Expediente consolidado con timeline y documentos. |
| GET | `/api/catalogos` | Público | Plantas, familias y cargos. |
| GET | `/api/perfiles` | Admin, analista, evaluador, jefatura | Perfiles de cargo versionados; lectura para evaluación. |
| POST | `/api/perfiles` | Admin, jefatura | Crea una versión borrador. |
| PUT | `/api/perfiles/:id` | Admin, jefatura | Edita un borrador. |
| POST | `/api/perfiles/:id/aprobar` | Admin, jefatura | Aprueba una versión. |
| GET | `/api/requisiciones?familia=&estado=&q=` | Admin, analista, jefatura | Lista requisiciones con filtros. |
| POST | `/api/requisiciones` | Admin, analista, jefatura | Crea una requisición. |
| POST | `/api/requisiciones/:id/:accion` | Admin, analista | Envía, aprueba, rechaza, publica, cierra o cancela. |
| GET | `/api/public/empleos?q=&familia=` | Público | Vacantes publicadas con búsqueda y filtro por categoría. |
| GET | `/api/public/empleos/:id` | Público | Detalle de una vacante publicada. |
| GET | `/api/public/mi-postulacion/:token` | Público | Estado de la postulación y derechos. |
| POST | `/api/public/mi-postulacion/:token/derechos` | Público | Solicitud de acceso, rectificación o supresión. |
| GET | `/api/notificaciones` | Sesión | Historial de correos por solicitud o candidato. |
| POST | `/api/notificaciones/:id/reenviar` | Admin, analista | Reintenta un correo. |
| GET | `/api/dashboard` | Sesión | Cuatro indicadores del proceso. |
| GET | `/api/estadisticas` | Sesión | Agregados para la sección de estadísticas. |
| GET | `/api/m365/estado` | Admin, analista | Modo M365, credenciales y workspace configurado. |
| PUT | `/api/m365/workspace` | Admin | Guarda los IDs de SharePoint y Planner. |
| POST | `/api/m365/probar` | Admin | Prueba token, sitio, biblioteca, Planner y calendario. |
| GET | `/api/m365/planner/tareas` | Admin, analista | Tareas del plan de Planner. |
| GET | `/api/m365/planner/tablero` | Admin, analista, evaluador | Tres etapas del proceso y tareas vinculadas. |
| GET | `/api/m365/archivos?ruta=` | Admin, analista | Biblioteca real de SharePoint enriquecida con la solicitud. |
| GET | `/api/m365/sharepoint/items?ruta=` | Admin, analista | Ítems de la biblioteca de SharePoint. |
| GET | `/api/m365/reuniones?desde=&hasta=` | Admin, analista | Reuniones de Teams del organizador. |
| POST | `/api/m365/solicitudes/:id/sincronizar` | Admin, analista | Encola carpeta de SharePoint y tarea de Planner (202). |
| POST | `/api/m365/solicitudes/:id/enviar-correo` | Admin, analista | Encola el envío del informe por Exchange (202). |
| POST | `/api/m365/solicitudes/:id/agendar` | Admin, analista | Crea la reunión de Teams y guarda fecha, hora y enlace. |
| POST | `/api/m365/solicitudes/:id/generar-informe` | Admin, analista | Genera un Excel con la evaluación y las preguntas de la familia. |
| POST | `/api/m365/solicitudes/:id/transcripcion` | Admin, analista | Descarga el VTT de Teams y lo sube a SharePoint. |
| POST | `/api/m365/solicitudes/:id/generar-informe-ia` | Admin, analista | Analiza el VTT con Salmi y genera un Excel con citas. |
| POST | `/api/asistente/publico/chat` | Público | Chat público de Salmi. |
| POST | `/api/asistente/chat` | Sesión | Chat interno de Salmi. |
| GET | `/api/asistente/identidad` | Sesión (4 roles) | Identidad, rol, alcance y herramientas del agente. |
| GET | `/api/asistente/conversaciones` | Sesión (4 roles) | Lista conversaciones internas. |
| GET | `/api/asistente/contexto` | Sesión (4 roles) | Contexto de una solicitud o candidato sin crear la conversación. |
| POST | `/api/asistente/conversaciones` | Sesión (4 roles) | Crea una conversación (`general`, `solicitud`, `candidato`, `postulaciones`). |
| PATCH | `/api/asistente/conversaciones/:id/contexto` | Sesión (4 roles) | Cambia la persona o la bandeja del hilo. |
| GET | `/api/asistente/conversaciones/:id` | Sesión (4 roles) | Obtiene una conversación y sus propuestas pendientes. |
| POST | `/api/asistente/conversaciones/:id/mensajes` | Sesión (4 roles) | Envía un mensaje y devuelve trazas o una propuesta. |
| POST | `/api/asistente/conversaciones/:id/acciones/:accionId/confirmar` | Sesión (4 roles) | Ejecuta una propuesta con confirmación; el catálogo limita las acciones por rol. |
| POST | `/api/asistente/conversaciones/:id/acciones/:accionId/cancelar` | Sesión (4 roles) | Cancela una propuesta sin ejecutarla. |
| PATCH | `/api/asistente/conversaciones/:id` | Sesión | Renombra una conversación. |
| DELETE | `/api/asistente/conversaciones/:id` | Sesión | Elimina la conversación y sus mensajes. |

### Agente del dashboard

El chat interno está disponible para los cuatro roles, con herramientas filtradas por rol. Puede consultar personas, fichas, carpetas, Planner, correos, postulaciones y estadísticas, y **proponer** cambios de estado, movimientos de Planner, asignaciones, aceptación/rechazo de postulaciones, entrevistas, correos e informes. Para una postulación pendiente usa `buscar_postulacion` y `ver_postulacion`: esta última lee el CV y su texto extraído sin crear una ficha. Las escrituras se guardan en `asistente_acciones` y solo se ejecutan cuando el usuario confirma; expiran a los 10 minutos y cada paso queda en auditoría. El pod del asistente no ejecuta nada: devuelve un plan JSON que el backend valida con Zod, el rol de la sesión y la pertenencia del recurso.

Los documentos se suben a SharePoint; PostgreSQL guarda metadatos, enlace y texto extraído. La descarga exige sesión y redirige al enlace de SharePoint. **Pendiente:** retención, auditoría de accesos e importación delta.

### Worker y sincronización M365

- **Outbox:** cada 5 s crea carpetas `Año/Mes/Nombre - Cargo` y tareas de Planner automáticamente.
- **Correo:** cada 15 s procesa la cola de Brevo con prioridad para entrevistas y soporte.
- **Sync:** cada 60 s refleja buckets de Planner y avanza el delta de SharePoint.
- **Entrevistas:** cada 5 min busca transcripciones nuevas, las procesa con Salmi y escribe `Informe - Nombre.xlsx` en la carpeta.
- **Reconciliación:** cada 5 min crea carpetas/tareas faltantes y mueve carpetas antiguas a la estructura `Año/Mes`.
- **Límite:** los workers corren dentro del proceso de la API. Correo y outbox usan bloqueo; con más de una réplica, las suscripciones Graph, transcripciones, informes IA y reconciliación requieren liderazgo único.

## Pruebas

```bash
bun --filter backend test
```

La suite usa repositorios en memoria y Supertest; no necesita base de datos ni servicios externos. Al 2026-11-27: **38 archivos y 256 pruebas en verde**.

Cubre salud, configuración, sesión y permisos, candidatos, solicitudes, evaluaciones, postulaciones, documentos, dashboard, paginación, rate limiting, contrato del asistente, cliente Graph, notificaciones, requisiciones, expediente y portal del candidato.

## Documentación relacionada

- [Contrato y decisiones del MVP (archivado)](../docs/archivo/REQUERIMIENTOS_MVP.md)
- [Estado vigente](../docs/ESTADO.md)
- [Arquitectura vigente](../docs/arquitectura/ARQUITECTURA.md)
- [Base de datos y migraciones](../supabase/README.md)
- [Despliegue en k3s](../docs/despliegue/K3S.md)

---

Volver al [índice de documentación](../docs/README.md).
