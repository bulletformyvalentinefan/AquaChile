<p align="center">
  <img src="frontend/public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">AquaChile · Reclutamiento y Evaluación Psicolaboral</h1>

<p align="center">
  Plataforma web para gestionar postulaciones, evaluaciones psicolaborales y seguimiento de candidatos.
</p>

> **Aviso:** este proyecto no es un portal oficial de AquaChile ni está habilitado para recibir postulaciones reales. Todo el entorno usa datos sintéticos. No ingreses datos personales, CV reales ni información sensible. Para buscar ofertas vigentes y postular de verdad, usa el [portal oficial de empleos de AquaChile](https://trabajos.aquachile.com/).

---

## Índice

- [Qué es](#qué-es)
- [Funcionalidades](#funcionalidades)
- [Roles](#roles)
- [Cómo funciona](#cómo-funciona)
- [Arquitectura](#arquitectura)
- [Stack](#stack)
- [Inicio rápido](#inicio-rápido)
- [Estado actual](#estado-actual)
- [Calidad](#calidad)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Documentación](#documentación)
- [Seguridad y datos](#seguridad-y-datos)

## Qué es

AquaChile es una aplicación web que digitaliza el flujo de reclutamiento y evaluación psicolaboral de una empresa: recibe postulaciones, las clasifica, permite evaluar candidatos, agenda entrevistas y entrega indicadores al equipo de Reclutamiento y Selección.

El sistema tiene dos caras:

- **Portal público:** landing, vacantes publicadas, formulario de postulación, estado de la postulación y asistente Salmi.
- **Consola interna:** dashboard, triaje, candidatos, solicitudes, evaluaciones, Planner, documentos, agenda, estadísticas y asistente con herramientas.

La plataforma está desplegada en k3s y disponible en [aquachile.plop.blog](https://aquachile.plop.blog). Es un producto en operación controlada, no un servicio oficial de empleo.

## Funcionalidades

| Área | Qué permite |
|---|---|
| Captación | Formulario público con consentimiento y CV opcional; vacantes y postulación por cargo. |
| Triaje | Revisión de postulaciones por cargo, familia, palabras clave del CV, duplicados y campaña. |
| Candidatos | Registro, búsqueda, edición y expediente consolidado. |
| Solicitudes | Creación, asignación, estados, filtros, seguimiento y cierre con resultado. |
| Evaluaciones | Fecha, resultado, observaciones y scorecard por competencias. |
| Requisiciones | Flujo borrador → aprobación → publicación, catálogos y perfiles de cargo versionados. |
| Planner | Tablero de Microsoft Planner con tres etapas visibles y detalle lateral. |
| SharePoint | Navegador de carpetas, carga y descarga autenticada de CV, entrevistas e informes. |
| Agenda | Reuniones de Teams, invitación `.ics` y evento opcional en Google Calendar del organizador. |
| Comunicaciones | Correos transaccionales con plantillas, avisos internos y mensaje libre al postulante. |
| Analítica | Embudo, resultados, time-to-hire, tiempo por etapa y carga por evaluador. |
| Asistente IA | Salmi público y agente interno con herramientas filtradas por rol, confirmación de escrituras y guardrails de PII. |
| Acceso | Sesión interna y permisos por rol: administrador, analista, evaluador y jefatura. |

## Roles

| Rol | Alcance |
|---|---|
| Administrador | Operación completa y configuración de la plataforma. |
| Analista | Postulaciones, candidatos, solicitudes y triaje. |
| Evaluador | Solo las solicitudes asignadas y sus evaluaciones. |
| Jefatura | Consulta, seguimiento, sus requisiciones y administración de perfiles de cargo. |

La UI oculta acciones según el rol, pero el backend vuelve a validar permisos y pertenencia en cada ruta.

## Cómo funciona

```mermaid
flowchart LR
  A[Postulación pública] --> B[Triaje]
  B -->|Acepta| C[Candidato + solicitud]
  B -->|Rechaza| X[Fin]
  C --> D[Asignación y agenda]
  D --> E[Entrevista y evaluación]
  E --> F[Cierre con resultado]
  F --> G[Indicadores y seguimiento]
```

1. **Postulación:** la persona completa el formulario público y adjunta un CV opcional.
2. **Triaje:** un analista revisa antecedentes, filtros y duplicados; acepta o rechaza.
3. **Gestión:** la postulación aceptada se convierte en candidato y solicitud de evaluación.
4. **Agenda:** se asigna responsable y se agenda la entrevista; se envían invitaciones.
5. **Evaluación:** el evaluador registra fecha, resultado, observaciones y competencias.
6. **Cierre:** se registra el resultado final y se envía el informe.
7. **Seguimiento:** dashboard, estadísticas y expediente consolidan el estado del proceso.

## Arquitectura

```mermaid
flowchart LR
  U[Usuarios] --> CF[Cloudflare Tunnel]
  CF --> T[Traefik Ingress]

  subgraph K3S[k3s]
    T -->|/| WEB[Frontend React]
    T -->|/api| API[API Express]
    API --> DB[(PostgreSQL · Supabase)]
    API -->|interno| IA[Asistente Salmi]
    API -->|opcional| M365[Microsoft Graph]
    IA --> LLM[OpenCode Go / OpenRouter]
  end

  GH[GitHub] --> J[Jenkins]
  J --> ZOT[(Zot)]
  ZOT --> K3S
```

- El frontend y la API comparten dominio; el Ingress separa `/` de `/api`.
- La API es la única capa con acceso a PostgreSQL.
- El asistente es un pod interno `ClusterIP`, sin Ingress y sin acceso a la base.
- Microsoft Graph y Google Calendar son integraciones externas; Graph requiere credenciales en producción.
- Jenkins construye imágenes; Zot las almacena y Flux actualiza los manifiestos.

El detalle de la operación está en [docs/OPERACION.md](docs/OPERACION.md).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7 |
| Backend | Node.js 22, Express 5, Zod, PostgreSQL (`pg`) |
| Asistente | Node.js, Express, Zod, OpenCode Go y OpenRouter |
| Datos | PostgreSQL en Supabase y migraciones SQL |
| Integraciones | Microsoft Graph, Google Calendar, Brevo |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel, Jenkins, Kaniko, Zot y Flux |
| Calidad | Vitest, Testing Library y Supertest |
| Build | Bun 1.4 para instalar y compilar; Node 22 en runtime |

## Inicio rápido

Requisitos: Node.js 22 o superior, Bun 1.4 y un archivo `backend/.env` con la conexión a PostgreSQL/Supabase.

```bash
bun install
bun dev
```

| Servicio | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:3000 |
| Salud de la API | http://localhost:3000/api/salud |
| Documentación de la API | http://localhost:3000/api/docs |

Acceso de validación (sin contraseña, solo entorno controlado):

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

## Estado actual

La plataforma está en operación controlada sobre datos sintéticos. El flujo público, triaje, evaluación, Microsoft 365, notificaciones, agenda y agente del dashboard funcionan de punta a punta.

**Implementado**

- Formulario público, triaje, candidatos, solicitudes, evaluaciones, Planner, documentos y estadísticas.
- Requisiciones, catálogos, perfiles versionados, portal de empleo y postulación por vacante.
- Expediente, auditoría, comunicaciones y portal tokenizado del candidato.
- Microsoft 365: carpetas en SharePoint, tareas en Planner, reuniones de Teams, transcripción e informe en Excel.
- Asistente Salmi para los cuatro roles, con herramientas, confirmaciones y auditoría.
- API documentada con OpenAPI 3.0 y Swagger UI.
- Despliegue en k3s con Jenkins, Zot y Flux.

**Pendiente para producción**

- Autenticación real o SSO; hoy se usa una sesión de validación por `x-usuario-id`.
- Rate limiting compartido entre réplicas y límites adecuados para redes corporativas.
- Liderazgo único para workers de Graph, transcripciones, informes IA y reconciliación.
- Persistencia server-side de Google Calendar.
- Observabilidad, retención, borrado y RLS por usuario o asignación.
- E2E del flujo completo y prueba de carga automatizada en CI.

**Límites operativos**

- Datos sintéticos únicamente; no apto para PII real.
- Rate limits en memoria por pod: login 30/15 min por IP; públicos 30/min; asistente público 10/min y 40/día; asistente interno 20/min y 200/día por usuario.
- Dos réplicas de la API comparten la carga, pero no los contadores de rate limit.

## Calidad

- **103 archivos y 648 pruebas en verde** al 2026-12-01.
- Backend: 42 archivos, 296 pruebas, 86,5% de líneas.
- Frontend: 54 archivos, 293 pruebas, 85,2% de líneas.
- Asistente: 7 archivos, 59 pruebas de sanitización, inyección, fallback y contrato.
- `bun test`, `bun build` y `bun docs:check` se ejecutan localmente.
- Jenkins construye las imágenes y las publica en Zot; Flux reconcilia el despliegue.

## Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación React, portal público y consola interna. |
| `backend/` | API REST, módulos de negocio, workers e integraciones. |
| `asistente/` | Pod interno de Salmi: sanitización, prompts, LLM y fallback. |
| `supabase/` | Migraciones, esquema y datos sintéticos. |
| `k8s/` | Manifiestos de la aplicación en k3s. |
| `clusters/` | Bootstrap y automatización de Flux. |
| `infra/` | Jenkins y registry Zot. |
| `scripts/` | Utilidades de documentación, monitoreo y Kaniko. |
| `docs/` | Operación y despliegue. |

## Documentación

| Documento | Para qué |
|---|---|
| [docs/OPERACION.md](docs/OPERACION.md) | Despliegue, secretos, actualización, rollback y diagnóstico. |
| [backend/README.md](backend/README.md) | API, módulos, variables de entorno, workers y pruebas. |
| [frontend/README.md](frontend/README.md) | Rutas, componentes, sesión, tema y pruebas. |
| [asistente/README.md](asistente/README.md) | Salmi: arquitectura, roles, guardrails, modelos y endpoints. |
| [supabase/README.md](supabase/README.md) | Esquema, migraciones, seed y RLS. |
| [CHANGELOG.md](CHANGELOG.md) | Historial de cambios del proyecto. |

## Seguridad y datos

- La sesión actual es de validación: el frontend envía `x-usuario-id` y el backend resuelve el rol. No hay contraseña, JWT ni SSO; no debe usarse con datos reales.
- Validación de entrada con Zod, CORS restringido, Helmet, límite de body y rate limiting.
- Secretos en Kubernetes Secrets, fuera del repositorio.
- TLS validado contra PostgreSQL de Supabase.
- Los documentos viven en SharePoint; la descarga exige sesión.
- El asistente no recibe contexto crudo del navegador: solo identificadores; el backend autoriza y el pod sanitiza PII e inyección de prompts.

Para dudas de despliegue, revisa [docs/OPERACION.md](docs/OPERACION.md). Para cambios de código, actualiza el documento del área correspondiente en el mismo PR.
