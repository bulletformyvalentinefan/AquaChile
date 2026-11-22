<p align="center">
  <img src="frontend/public/img/aquachilemarca.png" alt="AquaChile" width="200">
</p>

<h1 align="center">AquaChile · Reclutamiento y Evaluación Psicolaboral</h1>

<p align="center">
  Plataforma no oficial inspirada en AquaChile para gestionar reclutamiento y evaluación psicolaboral, con datos exclusivamente ficticios.
</p>

<p align="center">
  <a href="https://aquachile.plop.blog">Sitio desplegado</a> ·
  <a href="docs/README.md">Documentación</a> ·
  <a href="docs/despliegue/K3S.md">Operación</a>
</p>

> **Fase de documentación:** 2 · Especificación de evolución (2026-11-21) · [Panel de documentación](docs/ESTADO.md) · [Qué está implementado](docs/IMPLEMENTADO.md)

---

## Visión general

Esta plataforma no es un portal oficial de AquaChile ni está habilitada para recibir postulaciones laborales reales. Implementa un flujo digital de reclutamiento y evaluación psicolaboral: formulario público de prueba, triaje de antecedentes ficticios, gestión de candidatos, solicitudes, evaluaciones e indicadores.

**Usar solo datos ficticios en todos los módulos y en el asistente. No ingresar datos personales ni enlaces a CV reales.** Los datos de prueba enviados por el formulario se guardan en la plataforma; la confirmación y su código no implican revisión por reclutadores, contacto, entrevista ni contratación. El consentimiento del formulario corresponde a esta prueba, no a un proceso de selección real.

Para buscar ofertas vigentes y postular realmente, utiliza el [portal oficial de empleos de AquaChile](https://trabajos.aquachile.com). Los ejemplos de vacantes del sitio son referencias estáticas y su vigencia debe comprobarse en ese portal externo.

La plataforma representa roles de reclutamiento, evaluación y jefatura con permisos diferenciados, sin operar procesos reales de la empresa.

## Capacidades principales

| Área | Capacidad |
|---|---|
| Captación | Formulario público de prueba, consentimiento y enlace ficticio de CV opcional. |
| Requisiciones | Flujo borrador → aprobación → publicación, con catálogo de plantas, cargos y familias. |
| Portal de empleo | Listado público de vacantes publicadas y postulación ligada a la vacante. |
| Perfiles de cargo | Competencias, tests y preguntas versionadas por cargo. |
| Triaje | Bandeja de postulaciones, aceptación o rechazo y conversión a candidato y solicitud. |
| Candidatos | Registro, edición, búsqueda y consulta de antecedentes. |
| Solicitudes | Creación, asignación de responsable, estados, filtros y seguimiento. |
| Evaluaciones | Registro de fecha, resultado, observaciones y actualización. |
| Planner | Tablero único de Microsoft Planner con tres etapas: Evaluación Recibida, Entrevista Agendada y Entrevista Realizada. |
| Archivos | Navegador único de la biblioteca real de SharePoint: `Año / Mes / Nombre - Cargo`. |
| Analítica | Dashboard con cuatro indicadores del proceso. |
| Asistente IA | Salmi: FAQ y apoyo contextual sobre fichas ficticias, con guardrails de PII y prompt injection. |
| Acceso | Sesión interna y permisos por rol: administrador, analista, evaluador y jefatura. |
| Expediente | Vista consolidada con timeline, documentos, comunicaciones y próxima acción. |
| Portal del candidato | Acceso tokenizado al estado de la postulación y solicitud de derechos. |
| Microsoft 365 | Lectura de Planner, SharePoint y Teams; escritura de carpetas, tareas, correo, reuniones y transcripciones cuando el workspace está configurado. |

## Roles y responsabilidades

| Rol | Alcance |
|---|---|
| Administrador | Operación completa de la plataforma. |
| Analista | Revisión de postulaciones, gestión de candidatos y creación de solicitudes. |
| Evaluador | Registro y actualización de evaluaciones psicolaborales. |
| Jefatura | Consulta y seguimiento del proceso. |

## Ejecución local

Requisitos: Node.js 22 o superior, pnpm 10 y un archivo `backend/.env` con la conexión a PostgreSQL/Supabase.

```bash
pnpm install
pnpm dev
```

| Servicio | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| API | `http://localhost:3000` |
| Salud de la API | `http://localhost:3000/api/salud` |

Cuentas de demostración (sin contraseña):

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

## Estado del producto y de la documentación

**Fase de documentación:** 2 · Especificación de evolución (2026-11-21) · [Panel de documentación](docs/ESTADO.md) · [Qué está implementado](docs/IMPLEMENTADO.md)

| Fase | Estado | Qué incluye |
|---|---|---|
| 0 · Fundación documental | Completada | README, arquitectura, API, testing, despliegue y entregables |
| 1 · Producto y mercado | Completada | Estudio de mercado, plan profesional y tesis de producto |
| 2 · Especificación de evolución | **Actual** | Features, pantallas, roles, flujo, datos, M365, IA y roadmap |
| 3 · Implementación S0 | Siguiente | Auth real, auditoría base, expediente, seed y E2E |
| 4 · Implementación S1–S3 | Planificada | Requisiciones, expediente, evaluación e informe |
| 5 · Piloto y operación | Futura | SSO, validación con tenant, datos reales, soporte y métricas |

### Implementado

Plataforma desplegada en k3s y verificable en `https://aquachile.plop.blog`; no es un servicio oficial de empleo ni un entorno apto para datos personales reales.

- Formulario público, triaje, candidatos, solicitudes, evaluación manual, Planner, documentos, dashboard, estadísticas, Salmi, roles demo y operación en k3s.
- S1: requisiciones, catálogos, perfiles versionados, portal de empleo y postulación por vacante.
- S2: auditoría, expediente consolidado, comunicaciones y portal tokenizado del candidato.
- Notificaciones por correo con cola en Postgres y proveedor HTTP compatible con Maddy/smtp2http.
- Integración Microsoft 365: carpetas automáticas en SharePoint, tarjetas automáticas en Planner, reuniones de Teams, transcripción VTT e informe IA escrito en Excel dentro de la carpeta.
- 54 archivos y 241 pruebas; CI por paquete.
- Detalle y evidencia: [IMPLEMENTADO.md](docs/IMPLEMENTADO.md).

### Parcial

- Autenticación real (hoy es por correo, sin contraseña), RLS por usuario/asignación, retención de documentos, auditoría de accesos, notificaciones entrantes, pruebas E2E y validación de M365 con un tenant real. M365 ya cubre lectura y escritura; faltan SSO, plantillas/cell mapping e importación delta.

### Hoja de ruta

- Requisiciones, perfil de cargo, portal de empleo, portal del candidato, batería de tests, entrevistas con scorecard, informes PDF, retención y IA con evidencia.
- Detalle: [docs/evolucion/](docs/evolucion/README.md). El estado de sprints está en [SPRINTS.md](docs/entregas/SPRINTS.md) y en el [Project #4](https://github.com/users/bulletformyvalentinefan/projects/4).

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
  IA --> LLM[OpenRouter]

  CI[GitHub Actions] -->|imágenes arm64| GHCR[(GHCR)]
  GHCR --> K3S
```

### Componentes

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS y React Router | Portal público y consola interna. |
| Servicios | Node.js, Express 5 y Zod | API REST, validación y reglas de negocio. |
| Asistente | Node.js, Express, Zod y OpenRouter | Pod interno que sanitiza el perfil y responde con fallback nativo. |
| Datos | PostgreSQL en Supabase y migraciones SQL | Persistencia, evolución del esquema y datos de referencia. |
| Integraciones | Microsoft Graph (app-only) | Planner, SharePoint, Teams y Exchange cuando el workspace está configurado. |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel, GHCR y Flux | Ejecución, enrutamiento, TLS y distribución de imágenes. |
| Calidad | Vitest, Testing Library, Supertest y GitHub Actions | Pruebas automatizadas e integración continua. |

## Flujo principal

1. **Postulación:** se completa el formulario público solo con datos ficticios y, opcionalmente, un enlace ficticio de CV.
2. **Triaje:** un analista revisa la postulación y decide si continúa.
3. **Gestión:** la postulación aceptada se convierte en candidato y solicitud de evaluación.
4. **Evaluación:** el evaluador registra fecha, resultado, observaciones y estado. Guardar como `Completada` finaliza la solicitud y mueve el Planner a `Informe enviado`.
5. **Seguimiento:** jefatura y administración consultan el estado y los indicadores.

El indicador **Evaluaciones completadas** cuenta evaluaciones `Completada`, no solicitudes cerradas sin evaluación. El campo JSON `finalizadas` conserva ese nombre en el contrato de la API.

## API

La API REST expone servicios para salud, autenticación, postulaciones, candidatos, solicitudes, evaluaciones, documentos, dashboard, asistente, requisiciones, empleos, expediente, notificaciones y Microsoft 365. Las rutas internas requieren sesión y validan permisos por rol. El contrato y los endpoints están en [backend/README.md](backend/README.md).

La sesión es de demostración: el frontend envía `x-usuario-id` y el backend resuelve el rol. No hay contraseña ni JWT.

## Seguridad y operación

- Sesión interna con permisos diferenciados por rol.
- Validación de esquemas con Zod, CORS restringido, rate limiting, cabeceras de seguridad y límite de tamaño de las solicitudes.
- Conexión TLS validada contra PostgreSQL de Supabase.
- Endpoints de salud y readiness para monitoreo.
- Documentos en SharePoint, con descarga que exige sesión y límite de 5 MB.
- Secretos gestionados mediante Kubernetes Secrets, fuera del repositorio.
- Imágenes `linux/arm64` publicadas en GHCR y desplegadas en k3s.
- El asistente no recibe el contexto crudo del navegador: solo identificadores; el backend autoriza y el pod sanitiza PII e prompt injection antes del LLM.
- Solo se usan datos ficticios; los tiers gratuitos no son aptos para PII real.

## Calidad y entrega

- **54 archivos y 241 pruebas en verde** al 2026-11-21.
- **Frontend:** 24 archivos y 94 pruebas con Vitest y Testing Library.
- **Backend:** 23 archivos y 112 pruebas con Vitest y Supertest.
- **Asistente:** 7 archivos y 35 pruebas de sanitización, inyección, fallback y contrato.
- **Integración continua:** jobs independientes `Test Frontend`, `Test Backend` y `Test Asistente`; la publicación de imágenes requiere que todos pasen.
- **Despliegue:** imágenes versionadas en GHCR y manifiestos de Kubernetes versionados en el repositorio.

El detalle está en [COBERTURA_TESTING.md](docs/frontend/COBERTURA_TESTING.md).

## Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación web React y sus pruebas. |
| `backend/` | API REST en Express, módulos de negocio y pruebas. |
| `asistente/` | Pod interno de Salmi: sanitización, prompts, LLM con fallback y pruebas. |
| `supabase/` | Migraciones, esquema y datos de referencia. |
| `k8s/` | Manifiestos de despliegue en k3s. |
| `clusters/` | Bootstrap y automatización de Flux. |
| `docs/` | Arquitectura, backend, frontend, operación y entregables. |
| `.github/` | Workflows de integración continua y publicación de imágenes. |

## Documentación

- [Índice de documentación](docs/README.md)
- [Panel de documentación](docs/ESTADO.md)
- [Qué está implementado](docs/IMPLEMENTADO.md)
- [Guía de documentación](docs/_meta/GUIA_DOCUMENTACION.md)
- [Plan de producto profesional](docs/producto/PLAN_PRODUCTO_PROFESIONAL.md)
- [Evolución del producto](docs/evolucion/README.md)
- [Arquitectura](docs/arquitectura/ARQUITECTURA.md)
- [Frontend](frontend/README.md)
- [Backend](backend/README.md)
- [Asistente Salmi](docs/asistente/ARQUITECTURA.md)
- [Base de datos y migraciones](supabase/README.md)
- [Cobertura de pruebas](docs/frontend/COBERTURA_TESTING.md)
- [Despliegue en k3s](docs/despliegue/K3S.md)
- [ERS académico](docs/frontend/ERS.md)
- [Sprints](docs/entregas/SPRINTS.md)
- [Checklist de aceptación](docs/entregas/ACEPTACION_MVP.md)

## Evolución

La integración **Microsoft 365** es la fuente visible de archivos y Planner. Al aceptar una postulación se crea automáticamente la carpeta `Año/Mes/Nombre - Cargo` y la tarjeta en Planner. Al mover la tarjeta a entrevista se pide fecha/hora, se crea la reunión de Teams con el usuario que la movió y, al terminar, un worker procesa la transcripción y escribe el informe IA en SharePoint. SSO, plantillas/cell mapping e importación delta siguen pendientes. El diseño completo está en [docs/producto-m365/](docs/producto-m365/PRODUCTO_M365.md).

La primera vertical de **S1 Reclutamiento** (requisiciones, perfiles, portal de empleo y postulación por vacante) y **S2 Expediente** (auditoría, timeline, portal del candidato y comunicaciones) ya están implementadas sobre la sesión demo. Ver [docs/IMPLEMENTADO.md](docs/IMPLEMENTADO.md).

La siguiente versión está especificada en [docs/evolucion/](docs/evolucion/README.md). No se considera implementada hasta que aparezca en [docs/IMPLEMENTADO.md](docs/IMPLEMENTADO.md).

## Mantenimiento de la documentación

1. **Si cambias código, actualiza el documento correspondiente en el mismo PR.**
2. **Si implementas una feature, agrégala a [docs/IMPLEMENTADO.md](docs/IMPLEMENTADO.md).**
3. **Si un documento queda obsoleto, muévelo a [docs/archivo/](docs/archivo/README.md)** y actualiza el índice.
4. **Si agregas un documento, usa [docs/_meta/PLANTILLA.md](docs/_meta/PLANTILLA.md)** y agrégalo a [docs/README.md](docs/README.md).
5. **Actualiza [docs/ESTADO.md](docs/ESTADO.md) y la fase de este README** cuando cambie el estado.
6. **Ejecuta `pnpm docs:check`** antes de cerrar el PR.

Reglas completas: [docs/_meta/GUIA_DOCUMENTACION.md](docs/_meta/GUIA_DOCUMENTACION.md).
