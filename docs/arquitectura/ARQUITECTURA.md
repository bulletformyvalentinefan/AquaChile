<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Arquitectura · AquaChile</h1>

<p align="center">
  Plataforma de reclutamiento y evaluación psicolaboral desplegada en k3s.
</p>

---

## 1. Visión general

AquaChile evalúa candidatos mediante un flujo que antes vivía disperso entre formularios, correo, Excel y carpetas. La plataforma centraliza ese proceso en una aplicación web:

1. Un postulante envía sus antecedentes por el portal público.
2. Un analista revisa la postulación y la convierte en candidato y solicitud.
3. Un evaluador registra la evaluación psicolaboral.
4. Jefatura y administración consultan el avance y los indicadores.

La aplicación **no es un portal oficial de AquaChile**. El entorno actual usa datos sintéticos; el paso a datos reales requiere autenticación, retención y controles de privacidad.

## 2. Arquitectura de ejecución

```mermaid
flowchart LR
  U[Usuarios] --> CF[Cloudflare Tunnel]

  subgraph K3S[k3s · Oracle Cloud]
    T[Traefik Ingress]
    WEB[Frontend React]
    API[API Express]
    IA[Asistente Salmi]
  end

  CF --> T
  T -->|/| WEB
  T -->|/api| API
  API --> DB[(PostgreSQL · Supabase)]
  API -->|interno| IA
  API -->|opcional| M365[Microsoft Graph]
  IA --> LLM[OpenCode Go / OpenRouter]

  GH[GitHub] -->|webhook| J[Jenkins en k3s]
  J -->|imágenes arm64| ZOT[(Zot local)]
  ZOT --> K3S
```

- El frontend y la API comparten dominio; el Ingress separa `/` de `/api`.
- La API es la única capa con acceso a PostgreSQL.
- El asistente es un pod interno `ClusterIP`, sin Ingress ni acceso a la base.
- Google Calendar se integra desde el navegador con Google Identity Services y la API REST de Calendar; no pasa por Graph.
- Microsoft Graph es opcional: solo se usa si el workspace está configurado en `/m365`.
- Flux reconcilia los manifiestos de `k8s/` y actualiza las imágenes publicadas en Zot.

### Réplicas y workers

- `aquachile-web`: 1 réplica.
- `aquachile-api`: 2 réplicas. Correo y outbox usan `FOR UPDATE SKIP LOCKED`; las suscripciones Graph, transcripciones, informes IA y reconciliación corren en cada réplica y requieren liderazgo único antes de escalar.
- `aquachile-asistente`: 1 réplica, sin acceso a la base.

## 3. Stack

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS, React Router | Portal público y consola interna. |
| Servicios | Node.js, Express 5, Zod | API REST, validación y reglas de negocio. |
| Asistente | Node.js, Express, Zod, OpenCode Go y OpenRouter | Sanitiza el perfil y responde con fallback nativo. |
| Datos | PostgreSQL en Supabase, migraciones SQL | Persistencia y evolución del esquema. |
| Integraciones | Microsoft Graph app-only y Google Calendar API | Planner, SharePoint, Teams, Exchange y calendario del organizador. |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel, Zot, Flux y Jenkins | Ejecución, enrutamiento, TLS, distribución e integración continua. |
| Calidad | Vitest, Testing Library, Supertest | Pruebas automatizadas locales; Jenkins construye y publica imágenes. |

## 4. Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación React y sus pruebas. |
| `backend/` | API Express, módulos de negocio y pruebas. |
| `asistente/` | Pod interno de Salmi. |
| `supabase/` | Migraciones, seed y configuración del CLI. |
| `k8s/` | Manifiestos de despliegue. |
| `infra/` | Jenkins y registry Zot. |
| `clusters/` | Bootstrap y automatización de Flux. |
| `docs/` | Arquitectura, producto, operación y entregables. |
| `.github/` | Workflows anteriores, conservados como respaldo histórico. |

## 5. Modelo de datos

El esquema versionado vive en [`supabase/migrations/`](../../supabase/migrations). Tablas principales:

| Tabla | Contenido |
|---|---|
| `usuarios` | Cuentas y rol (`admin`, `analista`, `evaluador`, `jefatura`). |
| `candidatos` | Personas registradas por el equipo interno. Los tags se retiraron con la migración `20261127210000_quitar_tags_candidatos.sql`. |
| `solicitudes` | Evaluaciones solicitadas, estado, responsable, etapa, agenda y evento de Google del organizador en columnas propias. |
| `evaluaciones` | Resultado, observaciones, fecha y estado (`Borrador`/`Completada`). |
| `postulaciones` | Envíos del portal público, CV, texto extraído y triaje. |
| `documentos` | CV, entrevista e informe; metadatos, enlace a SharePoint y texto extraído. |
| `conversaciones` y `conversacion_mensajes` | Historial del asistente interno. |
| `asistente_acciones` | Propuestas de escritura, expiración e idempotencia. |
| `mensajes` | Cola e historial de correos transaccionales. |
| `plantillas_mensaje` | Overrides de plantillas de correo. |
| `correos_bloqueados` | Rebotes duros y quejas. |
| `workspace_m365` | Workspace, remitente y cursor delta de Microsoft 365. |
| `sync_outbox` | Cola de operaciones M365 con reintentos. |
| `familias_cargo_plantillas` | Plantillas y `cell_mapping` por familia; aún no se usa en el flujo actual. |
| `plantas`, `familias_cargo`, `cargos` | Catálogos de S1. |
| `perfiles_cargo` | Perfiles versionados por cargo. |
| `requisiciones`, `requisicion_aprobaciones` | Vacantes y su flujo de aprobación. |
| `eventos_auditoria` | Timeline y trazabilidad de acciones. |
| `acceso_candidato` | Tokens hasheados del portal del candidato. |
| `solicitudes_derecho` | Solicitudes de acceso, rectificación o supresión. |

Reglas vigentes:

- Los IDs son UUID de punta a punta.
- Completar una evaluación deja la solicitud en `Entrevista Realizada`; el cierre se registra con el resultado desde la ficha. La etapa `Informe enviado` del Planner se muestra dentro de `Entrevista Realizada`.
- Una solicitud `En proceso` debe conservar responsable.
- RLS está habilitado en todas las tablas, pero sin políticas: la Data API de Supabase queda denegada y solo el backend (conexión Postgres) accede.
- Los documentos se limitan a 5 MB y a formatos por tipo: `.pdf`/`.doc`/`.docx` para CV, `.doc`/`.docx` para entrevista y `.xls`/`.xlsx` para informe.
- Los archivos se suben a SharePoint; Postgres guarda metadatos, enlace y texto extraído. La descarga exige sesión y redirige al enlace de SharePoint.
- El evento de Google del organizador se guarda en `organizador_google_event_url` y `organizador_google_event_id`; `calendar_event_url` queda para el calendario de la entrevista. El `.ics` del candidato y del responsable se envía por Brevo.

## 6. Roles y permisos

| Rol | Alcance |
|---|---|
| `admin` | Operación completa y configuración. |
| `analista` | Reclutamiento, postulaciones, candidatos, solicitudes y triaje. |
| `evaluador` | Solo las solicitudes asignadas (`responsable_id`). |
| `jefatura` | Sus requisiciones (`solicitante_id`), métricas agregadas y administración de perfiles de cargo. |

La administración de perfiles queda en `admin` y `jefatura`; `analista` y `evaluador` mantienen la lectura porque la evaluación la necesita. La UI oculta acciones con `puede()` en `frontend/src/context/SesionContext.tsx` y bloquea rutas con `RutaPermitida`; el backend vuelve a validar con `exigirRol` y las comprobaciones de alcance. Nunca se confía solo en el navegador.

## 7. Flujo principal

1. **Postulación:** formulario público con consentimiento, honeypot y rate limit. El CV se extrae y se guarda su texto.
2. **Triaje:** el analista filtra por cargo del catálogo, familia y palabras clave; acepta o rechaza. Aceptar crea candidato y solicitud.
3. **Gestión:** se asigna responsable, se ajustan observaciones y se mueve la etapa del Planner.
4. **Agenda:** al mover a `Entrevista Agendada` se crea la reunión de Teams. El candidato y el responsable reciben `.ics`; el organizador puede crear el evento en su Google Calendar.
5. **Evaluación:** el evaluador registra fecha, resultado, observaciones y estado.
6. **Cierre:** el resultado final se registra desde la ficha; el estado pasa a `Finalizada` y se envía el informe. Completar la evaluación solo deja `Entrevista Realizada`.
7. **Seguimiento:** el dashboard calcula candidatos, pendientes, en proceso y evaluaciones completadas.

## 8. Seguridad y operación

- Sesión de validación por correo, sin contraseña ni JWT. **No apta para producción.**
- Validación de entrada con Zod y límite de body de 100 KB.
- CORS restringido; en producción no se necesitan cabeceras porque frontend y API comparten dominio.
- Rate limiting: login 30/15 min por IP; públicos 30/min por IP; asistente público 10/min y 40/día por IP; asistente interno 20/min y 200/día por usuario. Son contadores en memoria por pod.
- Helmet, honeypot y descarga de documentos con sesión.
- Secretos en Kubernetes Secrets, fuera del repositorio.
- TLS validado contra la CA de Supabase (`backend/certs/`).
- Datos sintéticos en el entorno actual.

## 9. Capacidad observada

Prueba real contra producción el 2026-11-27, desde una sola IP de prueba:

| Escenario | Resultado |
|---|---|
| 100 lecturas concurrentes | 100/100 OK · p95 3,35 s |
| 100 mensajes simples a Salmi | 100/100 OK · p95 5,64 s |
| 40 conversaciones de agente con herramientas | 40/40 OK · p95 9,56 s |
| 70 intentos de login desde una IP | 49 OK · 21 con 429 |
| Ráfaga desde un solo usuario del asistente | 429 al agotar la cuota por usuario |

La concurrencia del backend no fue el cuello de botella; los límites por IP/usuario y la cuota del proveedor LLM sí.

## 10. Límites y pendientes

| Pendiente | Impacto |
|---|---|
| Autenticación real con contraseña/JWT o SSO | La sesión actual se puede falsificar con un UUID. |
| Rate limiting compartido | Con 2 réplicas los contadores no son consistentes y se reinician al reiniciar. |
| Liderazgo de workers | Graph, transcripciones, informes IA y reconciliación pueden duplicarse en las 2 réplicas. |
| Google Calendar server-side | Hoy la conexión queda en el navegador; no sigue al usuario entre equipos. |
| Observabilidad | Faltan métricas, trazas, alertas, costo LLM y profundidad de colas. |
| RLS por usuario/asignación | El backend tiene acceso privilegiado a toda la base. |
| Supabase Storage y retención | Los archivos viven en SharePoint; falta política de purga y auditoría de accesos. |
| Auditoría y notificaciones | Hay historial por solicitud y en el expediente; faltan avisos persistentes y auditoría de accesos. |
| Integración M365 | Lectura y escritura implementadas; faltan validación con tenant real, SSO, plantillas/cell mapping e importación delta. |
| Pruebas E2E del flujo persistido | La suite actual es de componentes y API. |

## 11. Documentación relacionada

- [README principal](../../README.md)
- [Frontend](../../frontend/README.md)
- [Backend](../../backend/README.md)
- [Base de datos](../../supabase/README.md)
- [Despliegue en k3s](../despliegue/K3S.md)
- [Integración M365](../producto-m365/PRODUCTO_M365.md)
- [Estado del producto](../ESTADO.md)
