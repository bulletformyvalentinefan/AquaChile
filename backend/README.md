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

- Autentica la sesión de demostración y resuelve el rol.
- Valida permisos por rol en cada ruta interna.
- Persiste candidatos, solicitudes, evaluaciones, postulaciones y documentos.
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
│   │   └── asistente/
│   └── test/fakes.ts           Repositorios en memoria para pruebas
├── certs/                      CA de Supabase para TLS
└── package.json
```

Cada módulo separa `routes`, `controller`, `service`, `repository` y `model`. Los repositorios se inyectan en `crearApp`, lo que permite probar la API sin base de datos.

## Ejecución

Desde la raíz del repositorio:

```bash
pnpm install
pnpm --filter backend dev
```

La API queda en `http://localhost:3000`. El frontend de Vite redirige `/api` a ese puerto.

Comandos útiles:

```bash
pnpm --filter backend test
pnpm --filter backend build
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
| `ASISTENTE_TIMEOUT_MS` | No | Timeout de la llamada al asistente. Por defecto `30000`. |
| `AZURE_TENANT_ID` | En producción | Directory (tenant) ID de la app registration de Microsoft Graph. |
| `AZURE_CLIENT_ID` | En producción | Application (client) ID de la app registration. |
| `AZURE_CLIENT_SECRET` | En producción | Client secret; no se guarda en la base ni se expone al frontend. |

El remitente de Exchange (`sender_email`) se configura por workspace desde `/m365`; no es una variable de entorno.

El arranque falla con un mensaje explícito si una variable obligatoria falta o tiene formato inválido.

## Sesión y permisos

La autenticación es de demostración:

1. `POST /api/auth/login` recibe un correo y busca al usuario en `usuarios`.
2. El frontend guarda el usuario y envía su UUID en la cabecera `x-usuario-id`.
3. `cargarSesion` valida el UUID y carga el usuario; `exigirRol` restringe la ruta.

No hay contraseña, JWT, expiración ni refresh. Es una limitación conocida del MVP y no debe usarse con datos reales.

| Rol | Alcance |
|---|---|
| `admin` | Operación completa. |
| `analista` | Postulaciones, candidatos y solicitudes. |
| `evaluador` | Evaluaciones y transiciones de estado. |
| `jefatura` | Consulta y seguimiento. |

## Endpoints

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/salud` | Público | Liveness del proceso. |
| GET | `/api/salud/ready` | Público | Readiness de la base de datos. |
| POST | `/api/auth/login` | Público | Login por correo. |
| GET | `/api/usuarios?rol=` | Sesión | Lista usuarios, opcionalmente por rol. |
| GET | `/api/candidatos` | Sesión | Lista y busca candidatos. |
| GET | `/api/candidatos/:id` | Sesión | Obtiene un candidato. |
| POST | `/api/candidatos` | Admin, analista | Crea un candidato. |
| PUT | `/api/candidatos/:id` | Admin, analista | Actualiza un candidato. |
| GET | `/api/solicitudes` | Sesión | Lista con filtros y paginación. |
| GET | `/api/solicitudes/:id` | Sesión | Detalle de una solicitud. |
| POST | `/api/solicitudes` | Admin, analista | Crea una solicitud. |
| PUT | `/api/solicitudes/:id` | Admin, analista | Actualiza responsable y observaciones. |
| PATCH | `/api/solicitudes/:id/estado` | Admin, evaluador | Cambia el estado de la solicitud. |
| PATCH | `/api/solicitudes/:id/planner` | Admin, analista, evaluador | Mueve la etapa del Planner. |
| GET | `/api/evaluaciones` | Sesión | Lista evaluaciones. |
| GET | `/api/evaluaciones/:id` | Sesión | Obtiene una evaluación. |
| POST | `/api/evaluaciones` | Admin, evaluador | Registra una evaluación. |
| PUT | `/api/evaluaciones/:id` | Admin, evaluador | Actualiza una evaluación. |
| GET | `/api/solicitudes/:id/documentos` | Sesión | Lista documentos de una solicitud. |
| PUT | `/api/solicitudes/:id/documentos/:tipo` | Admin, analista, evaluador | Sube CV, entrevista o informe (máx. 5 MB). |
| GET | `/api/documentos/:id/download` | Sesión | Descarga autenticada de un documento. |
| POST | `/api/public/postulaciones` | Público | Formulario público con rate limit y honeypot. |
| GET | `/api/postulaciones` | Sesión | Lista postulaciones pendientes. |
| PATCH | `/api/postulaciones/:id/aceptar` | Admin, analista | Acepta y convierte en candidato/solicitud. |
| PATCH | `/api/postulaciones/:id/rechazar` | Admin, analista | Rechaza una postulación. |
| GET | `/api/dashboard` | Sesión | Cuatro indicadores del proceso. |
| GET | `/api/estadisticas` | Sesión | Agregados para la sección de estadísticas. |
| GET | `/api/m365/estado` | Admin, analista, evaluador | Modo M365, credenciales y workspace configurado. |
| PUT | `/api/m365/workspace` | Admin | Guarda los IDs de SharePoint y Planner. |
| POST | `/api/m365/probar` | Admin | Prueba token, sitio, biblioteca, Planner y calendario. |
| GET | `/api/m365/planner/tareas` | Admin, analista, evaluador | Tareas del plan de Planner. |
| GET | `/api/m365/sharepoint/items?ruta=` | Admin, analista, evaluador | Ítems de la biblioteca de SharePoint. |
| GET | `/api/m365/reuniones?desde=&hasta=` | Admin, analista, evaluador | Reuniones de Teams del organizador. |
| POST | `/api/m365/solicitudes/:id/sincronizar` | Admin, analista, evaluador | Encola carpeta de SharePoint y tarea de Planner (202). |
| POST | `/api/m365/solicitudes/:id/enviar-correo` | Admin, analista, evaluador | Encola el envío del informe por Exchange (202). |
| POST | `/api/m365/solicitudes/:id/agendar` | Admin, analista, evaluador | Crea la reunión de Teams y guarda fecha, hora y enlace. |
| POST | `/api/m365/solicitudes/:id/generar-informe` | Admin, analista, evaluador | Genera un Excel con la evaluación y las preguntas de la familia. |
| POST | `/api/m365/solicitudes/:id/transcripcion` | Admin, analista, evaluador | Descarga el VTT de Teams y lo sube a SharePoint. |
| POST | `/api/m365/solicitudes/:id/generar-informe-ia` | Admin, analista, evaluador | Analiza el VTT con Salmi y genera un Excel con citas. |
| POST | `/api/asistente/publico/chat` | Público | Chat público de Salmi. |
| POST | `/api/asistente/chat` | Sesión | Chat interno de Salmi. |
| GET | `/api/asistente/conversaciones` | Sesión | Lista conversaciones internas. |
| GET | `/api/asistente/contexto` | Sesión | Contexto de una solicitud o candidato sin crear la conversación. |
| POST | `/api/asistente/conversaciones` | Sesión | Crea una conversación. |
| GET | `/api/asistente/conversaciones/:id` | Sesión | Obtiene una conversación. |
| POST | `/api/asistente/conversaciones/:id/mensajes` | Sesión | Envía un mensaje. |
| DELETE | `/api/asistente/conversaciones/:id` | Sesión | Archiva una conversación. |

Los documentos se suben a SharePoint; PostgreSQL guarda metadatos, enlace y texto extraído. La descarga exige sesión y redirige al enlace de SharePoint. **Pendiente:** retención, auditoría de accesos e importación delta.

### Worker y sincronización M365

- **Outbox:** cada 15 s procesa `crear_carpeta_sharepoint`, `crear_tarea_planner` y `enviar_correo` con reintentos y backoff.
- **Sync:** cada 60 s refleja en la app los cambios de bucket de Planner y avanza el cursor delta de SharePoint.
- **Límite:** el worker corre dentro del proceso de la API; si el volumen crece, se extrae a un pod separado.
- La transcripción y los informes se ejecutan en el request; el outbox aún no los procesa de forma asíncrona.

## Pruebas

```bash
pnpm --filter backend test
```

La suite usa repositorios en memoria y Supertest; no necesita base de datos ni servicios externos. Al 2026-11-20: **19 archivos y 97 pruebas en verde**.

Cubre salud, configuración, sesión y permisos, candidatos, solicitudes, evaluaciones, postulaciones, documentos, dashboard, paginación, rate limiting, contrato del asistente y cliente Graph.

## Documentación relacionada

- [Contrato y decisiones del MVP (archivado)](../docs/archivo/REQUERIMIENTOS_MVP.md)
- [Arquitectura vigente](../docs/arquitectura/ARQUITECTURA.md)
- [Base de datos y migraciones](../supabase/README.md)
- [Despliegue en k3s](../docs/despliegue/K3S.md)
- [Guía de pruebas](../docs/GUIA_TESTS.md)

---

Volver al [índice de documentación](../docs/README.md).
