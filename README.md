<p align="center">
  <img src="frontend/public/img/aquachilemarca.png" alt="AquaChile" width="200">
</p>

<h1 align="center">AquaChile · Reclutamiento y Evaluación Psicolaboral</h1>

<p align="center">
  Plataforma no oficial inspirada en AquaChile para gestionar reclutamiento y evaluación psicolaboral, con datos exclusivamente sintéticos.
</p>

<p align="center">
  <a href="https://aquachile.plop.blog">Sitio desplegado</a> ·
  <a href="docs/README.md">Documentación</a> ·
  <a href="docs/despliegue/K3S.md">Operación</a>
</p>

> **Fase actual:** producto en operación controlada · M365 + agente + agenda · validación de carga 2026-11-27 · [Estado](docs/ESTADO.md) · [Qué está implementado](docs/IMPLEMENTADO.md)

---

## Visión general

Esta plataforma no es un portal oficial de AquaChile ni está habilitada para recibir postulaciones laborales reales. Implementa un flujo digital de reclutamiento y evaluación psicolaboral: formulario público, triaje de antecedentes, gestión de candidatos, solicitudes, evaluaciones, agenda e indicadores. El entorno actual opera con datos sintéticos; el paso a datos reales requiere autenticación, retención y controles de privacidad.

**Usar solo datos sintéticos en todos los módulos y en el asistente. No ingresar datos personales ni enlaces a CV reales.** Los datos de prueba enviados por el formulario se guardan en la plataforma; la confirmación y su código no implican revisión por reclutadores, contacto, entrevista ni contratación. El consentimiento del formulario corresponde a esta prueba, no a un proceso de selección real.

Para buscar ofertas vigentes y postular realmente, utiliza el [portal oficial de empleos de AquaChile](https://trabajos.aquachile.com). Los ejemplos de vacantes del sitio son referencias estáticas y su vigencia debe comprobarse en ese portal externo.

La plataforma representa roles de reclutamiento, evaluación y jefatura con permisos diferenciados, sin operar procesos reales de la empresa.

## Capacidades principales

| Área | Capacidad |
|---|---|
| Captación | Formulario público de prueba, consentimiento y enlace sintético de CV opcional. |
| Requisiciones | Flujo borrador → aprobación → publicación, con catálogo de plantas, cargos, familias y preguntas de filtro excluyentes. |
| Portal de empleo | Listado público de vacantes publicadas, postulación ligada a la vacante y knockout automático. |
| Perfiles de cargo | Competencias, tests y preguntas versionadas por cargo; administración para admin y jefatura, lectura para evaluación. |
| Triaje | Bandeja de postulaciones con filtro por cargo del catálogo, familia y palabras clave del CV; aceptación o rechazo, duplicados y origen/campaña. |
| Candidatos | Registro, edición y búsqueda. |
| Solicitudes | Creación, asignación masiva, estados, filtros, seguimiento y cierre con resultado. |
| Evaluaciones | Registro de fecha, resultado, observaciones y scorecard por competencias. |
| Planner | Tablero único de Microsoft Planner con tres etapas: Evaluación Recibida, Entrevista Agendada y Entrevista Realizada. |
| Agenda | Entrevistas en Teams con invitación .ics al candidato y al responsable; el organizador puede añadir el evento a su Google Calendar desde Planner. |
| Archivos | Navegador único de la biblioteca real de SharePoint: `Evaluador / Año / Mes / Nombre - Cargo`. |
| Analítica | Dashboard con embudo, resultados, time-to-hire, time-in-stage y SLA. |
| Comunicaciones | Plantillas de correo con variables y overrides en base de datos, mensaje libre al postulante y avisos internos con campanita y correo configurable. |
| Asistente IA | Salmi para los 4 roles internos, con herramientas y datos filtrados según el rol, guardrails de PII y prompt injection. |
| Acceso | Sesión interna y permisos por rol: administrador, analista, evaluador y jefatura. |
| Expediente | Vista consolidada con timeline, documentos, comunicaciones y próxima acción. |
| Portal del candidato | Acceso tokenizado al estado de la postulación y solicitud de derechos. |
| Microsoft 365 | Lectura de Planner, SharePoint y Teams; escritura de carpetas, tareas, correo, reuniones y transcripciones cuando el workspace está configurado. |

## Roles y responsabilidades

| Rol | Alcance |
|---|---|
| Administrador | Operación completa de la plataforma y Salmi con todas las herramientas. |
| Analista | Revisión de postulaciones, gestión de candidatos, creación de solicitudes y Salmi con todas las herramientas. |
| Evaluador | Evaluaciones psicolaborales; Salmi limitado a sus solicitudes asignadas, con lectura y las acciones de su rol. |
| Jefatura | Consulta y seguimiento; administra perfiles de cargo; Salmi en modo lectura para fichas, carpetas, Planner e indicadores. |

La administración de perfiles queda en `admin` y `jefatura`. `analista` y `evaluador` mantienen la lectura del perfil porque la necesitan en la evaluación. La sección de plantillas de correo ya no tiene UI: los textos se gestionan en el backend y sus overrides viven en Postgres.

## Ejecución local

Requisitos: Node.js 22 o superior, Bun 1.4 y un archivo `backend/.env` con la conexión a PostgreSQL/Supabase.

```bash
bun install
bun dev
```

| Servicio | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| API | `http://localhost:3000` |
| Salud de la API | `http://localhost:3000/api/salud` |

Acceso local con el seed (contraseña `demo1234`):

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

En producción los usuarios se crean con `node backend/scripts/crear-usuario.mjs` y su propia contraseña.

## Estado actual

La plataforma está en **operación controlada**: el flujo público, triaje, evaluación, Microsoft 365, notificaciones, agenda y el agente del dashboard funcionan sobre datos sintéticos. La validación de carga del 2026-11-27 soportó 100 lecturas concurrentes, 100 mensajes simples a Salmi y 40 conversaciones de agente con herramientas, sin errores. Los límites de login y de uso del asistente son la principal restricción para una sesión con muchas personas en la misma red.

### Implementado

Plataforma desplegada en k3s y verificable en `https://aquachile.plop.blog`; no es un servicio oficial de empleo ni un entorno apto para datos personales reales.

- Formulario público, triaje, candidatos, solicitudes, evaluación manual, Planner, documentos, dashboard, estadísticas y operación en k3s.
- S1: requisiciones, catálogos, perfiles versionados, portal de empleo y postulación por vacante.
- S2: auditoría, expediente consolidado, comunicaciones y portal tokenizado del candidato.
- Notificaciones por correo con cola en Postgres y Brevo como proveedor HTTP; invitaciones `.ics`, avisos internos en la campanita y correo alternativo configurable por usuario.
- Microsoft 365: carpetas automáticas en SharePoint, tarjetas en Planner, reuniones de Teams, transcripción VTT e informe IA en Excel.
- Agenda: evento de Teams con invitación al candidato y al responsable; el organizador puede crear el evento en su Google Calendar desde el modal de agendamiento.
- Agente del dashboard: lectura de personas, fichas, carpetas, Planner, correos, postulaciones e indicadores; escrituras con Permitir/Denegar y auditoría.
- API documentada con OpenAPI 3.0 y Swagger UI en `/api/docs`.
- **27 archivos y 239 pruebas de seguridad**; cobertura de módulos críticos **81,1% backend** y **75,42% frontend**; CI en GitHub Actions y `docs:check` en verde. Jenkins sigue publicando las imágenes.
- Detalle y evidencia: [IMPLEMENTADO.md](docs/IMPLEMENTADO.md).

### Pendiente

- SSO/Entra ID y gestión de usuarios. Hoy hay correo + contraseña (scrypt) y token firmado de 12 h; el header `x-usuario-id` queda solo para desarrollo/tests. El diseño de incorporación está en [docs/INCORPORACION_SSO.md](docs/INCORPORACION_SSO.md).
- Rate limiting compartido entre réplicas (hoy es memoria por pod) y límites de login adecuados para una red corporativa.
- Worker único o liderazgo para suscripciones Graph, transcripciones e informes IA; hoy corren en las dos réplicas del backend.
- Persistencia server-side de la conexión Google Calendar (hoy queda en el navegador).
- Observabilidad: latencia, 429, cola de correo, conexiones a Supabase y consumo de tokens del LLM.
- Validación con el tenant M365 definitivo, retención y borrado de CV, transcripciones e informes.
- E2E del flujo completo y prueba de carga automatizada en CI.

## Arquitectura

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

### Componentes

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS y React Router | Portal público y consola interna. |
| Servicios | Node.js, Express 5 y Zod | API REST, validación y reglas de negocio. |
| Asistente | Node.js, Express, Zod, OpenCode Go y OpenRouter | Pod interno que sanitiza el perfil y responde con fallback nativo. |
| Datos | PostgreSQL en Supabase y migraciones SQL | Persistencia, evolución del esquema y datos de referencia. |
| Integraciones | Microsoft Graph (app-only) | Planner, SharePoint, Teams y Exchange cuando el workspace está configurado. |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel, Zot y Flux | Ejecución, enrutamiento, TLS y distribución de imágenes. |
| Calidad | Vitest, Testing Library, Supertest | Pruebas automatizadas locales; Jenkins construye y publica. |

## Flujo principal

1. **Postulación:** se completa el formulario público solo con datos sintéticos y, opcionalmente, un enlace sintético de CV.
2. **Triaje:** un analista revisa la postulación y decide si continúa.
3. **Gestión:** la postulación aceptada se convierte en candidato y solicitud de evaluación.
4. **Evaluación:** el evaluador registra fecha, resultado, observaciones y estado. Guardar como `Completada` deja la solicitud en `Entrevista Realizada`; el cierre se registra con el resultado desde la ficha. La etapa `Informe enviado` del Planner se muestra dentro de `Entrevista Realizada`.
5. **Seguimiento:** jefatura y administración consultan el estado y los indicadores.

El indicador **Evaluaciones completadas** cuenta evaluaciones `Completada`, no solicitudes cerradas sin evaluación. El campo JSON `finalizadas` conserva ese nombre en el contrato de la API.

## API

La API REST expone servicios para salud, autenticación, postulaciones, candidatos, solicitudes, evaluaciones, documentos, dashboard, asistente, requisiciones, empleos, expediente, notificaciones y Microsoft 365. Las rutas internas requieren sesión y validan permisos por rol. El contrato y los endpoints están en [backend/README.md](backend/README.md).

La sesión usa correo + contraseña (scrypt) y un token firmado de 12 horas. El frontend envía `Authorization: Bearer`; `x-usuario-id` solo se acepta en desarrollo y tests.

## Seguridad y operación

- Sesión interna con permisos diferenciados por rol.
- Validación de esquemas con Zod, CORS restringido, rate limiting, cabeceras de seguridad y límite de tamaño de las solicitudes.
- Límites actuales: login 30/15 min por IP; endpoints públicos 30/min por IP; asistente público 10/min y 40/día por IP; asistente interno 20/min y 200/día por usuario. Son contadores en memoria y no se comparten entre réplicas.
- Conexión TLS validada contra PostgreSQL de Supabase.
- Endpoints de salud y readiness para monitoreo.
- Documentos en SharePoint, con descarga que exige sesión y límite de 5 MB.
- Secretos gestionados mediante Kubernetes Secrets, fuera del repositorio.
- Imágenes `linux/arm64` construidas por Jenkins y publicadas en el registry local Zot.
- El asistente no recibe el contexto crudo del navegador: solo identificadores; el backend autoriza y el pod sanitiza PII e prompt injection antes del LLM.
- Solo se usan datos sintéticos; los tiers gratuitos no son aptos para PII real.

## Calidad y entrega

- **27 archivos y 239 pruebas de seguridad** al 2026-12-03.
- **Frontend:** 9 archivos y 61 pruebas con Vitest y Testing Library; **75,42% de líneas** en rutas, sesión y formularios.
- **Backend:** 15 archivos y 145 pruebas con Vitest y Supertest; **81,1% de líneas** en módulos críticos.
- **Asistente:** 3 archivos y 33 pruebas de PII, prompt injection y contrato.
- **Integración continua:** GitHub Actions verifica tipos con `bun run typecheck`, ejecuta tests, cobertura y `docs:check` en cada push/PR; los tests de correo usan proveedores falsos y no envían correos reales.
- **Despliegue:** Jenkins construye y publica las imágenes en Zot; manifiestos de Kubernetes versionados en el repositorio.

## Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación web React y sus pruebas. |
| `backend/` | API REST en Express, módulos de negocio y pruebas. |
| `asistente/` | Pod interno de Salmi: sanitización, prompts, LLM con fallback y pruebas. |
| `supabase/` | Migraciones, esquema y datos de referencia. |
| `k8s/` | Manifiestos de despliegue en k3s. |
| `clusters/` | Bootstrap y automatización de Flux. |
| `docs/` | Documentación vigente, archivo e histórico. |
| `.github/` | Workflows de integración continua y publicación de imágenes. |

## Documentación

- [Índice de documentación](docs/README.md)
- [Estado del producto](docs/ESTADO.md)
- [Qué está implementado](docs/IMPLEMENTADO.md)
- [Contribuciones por rol](docs/CONTRIBUCIONES.md)
- [Incorporación de SSO](docs/INCORPORACION_SSO.md)
- [Arquitectura](docs/arquitectura/ARQUITECTURA.md)
- [Documentos y SharePoint](docs/arquitectura/DOCUMENTOS_Y_SHAREPOINT.md)
- [Asistente Salmi](docs/asistente/ARQUITECTURA.md)
- [UI del asistente](docs/asistente/UI.md)
- [Política de datos del asistente](docs/asistente/POLITICA_DATOS.md)
- [Modelos y fallback](docs/asistente/MODELOS.md)
- [Microsoft 365](docs/producto-m365/PRODUCTO_M365.md)
- [Motor del informe IA](docs/producto-m365/MOTOR_INFORME_IA.md)
- [Referencia técnica de Graph](docs/producto-m365/M365_REFERENCIA_TECNICA.md)
- [Despliegue en k3s](docs/despliegue/K3S.md)
- [Frontend](frontend/README.md)
- [Backend](backend/README.md)
- [Base de datos y migraciones](supabase/README.md)
- [Archivo e histórico](docs/archivo/README.md)

## Alcance actual

**Microsoft 365** es la fuente visible de archivos y Planner. Al aceptar una postulación se crea la carpeta `Año/Mes/Nombre - Cargo` y la tarjeta en Planner. Al mover la tarjeta a entrevista se crea la reunión de Teams; el candidato y el responsable reciben una invitación `.ics` y el organizador puede añadir el evento a su Google Calendar. Al terminar, un worker procesa la transcripción y escribe el informe IA en SharePoint. El detalle está en [PRODUCTO_M365.md](docs/producto-m365/PRODUCTO_M365.md).

**S1 Reclutamiento** (requisiciones, perfiles, portal de empleo y postulación por vacante) y **S2 Expediente** (auditoría, timeline, portal del candidato y comunicaciones) están implementados sobre el acceso de validación. El estado vigente, la capacidad observada y lo pendiente están en [ESTADO.md](docs/ESTADO.md) e [IMPLEMENTADO.md](docs/IMPLEMENTADO.md). Los documentos de la etapa anterior están en [archivo/](docs/archivo/README.md).

## Mantenimiento de la documentación

1. **Si cambias código, actualiza el documento correspondiente en el mismo PR.**
2. **Si implementas una feature, agrégala a [docs/IMPLEMENTADO.md](docs/IMPLEMENTADO.md).**
3. **Si un documento queda obsoleto, muévelo a [docs/archivo/](docs/archivo/README.md)** y actualiza el índice.
4. **Si agregas un documento, agrégalo a [docs/README.md](docs/README.md) y usa las convenciones del índice.**
5. **Actualiza [docs/ESTADO.md](docs/ESTADO.md) y la fase de este README** cuando cambie el estado.
6. **Ejecuta `bun docs:check`** antes de cerrar el PR.

Reglas completas: [docs/README.md](docs/README.md).
