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

---

## Visión general

Esta plataforma no es un portal oficial de AquaChile ni está habilitada para recibir postulaciones laborales reales. Implementa un flujo digital de reclutamiento y evaluación psicolaboral: formulario público de prueba, triaje de antecedentes ficticios, gestión de candidatos, solicitudes, evaluaciones e indicadores.

**Usar solo datos ficticios en todos los módulos y en el asistente. No ingresar datos personales ni enlaces a CV reales.** Los datos de prueba enviados por el formulario se guardan en la plataforma; la confirmación y su código no implican revisión por reclutadores, contacto, entrevista ni contratación. El consentimiento del formulario corresponde a esta prueba, no a un proceso de selección real.

Para buscar ofertas vigentes y postular realmente, utiliza el [portal oficial de empleos de AquaChile](https://trabajos.aquachile.com). Los ejemplos de vacantes del sitio son referencias estáticas y su vigencia debe comprobarse en ese portal externo.

La plataforma representa roles de reclutamiento, evaluación y jefatura con permisos diferenciados, sin operar procesos reales de la empresa.

## Capacidades principales

| Área | Capacidad |
|---|---|
| Captación | Formulario público de prueba, consentimiento de prueba y enlace ficticio de CV opcional. |
| Triaje | Bandeja de postulaciones, aceptación o rechazo y conversión a candidato y solicitud. |
| Candidatos | Registro, edición, búsqueda y consulta de antecedentes. |
| Solicitudes | Creación, asignación de responsable, estados, filtros y seguimiento. |
| Evaluaciones | Registro de fecha, resultado, observaciones y actualización de la evaluación. |
| Analítica | Dashboard con indicadores del proceso de reclutamiento y evaluación. |
| Asistente IA | Salmi: FAQ y apoyo contextual sobre fichas ficticias, con guardrails de PII y prompt injection; deriva empleo real al portal oficial. |
| Acceso | Sesión interna y permisos por rol: administrador, analista, evaluador y jefatura. |

## Roles y responsabilidades

| Rol | Alcance |
|---|---|
| Administrador | Operación completa de la plataforma. |
| Analista | Revisión de postulaciones, gestión de candidatos y creación de solicitudes. |
| Evaluador | Registro y actualización de evaluaciones psicolaborales. |
| Jefatura | Consulta y seguimiento del proceso. |

## Estado del MVP (2026-11-01)

Plataforma desplegada en k3s y verificable en `https://aquachile.plop.blog`; no es un servicio oficial de empleo ni un entorno apto para datos personales reales.

**Funciona:** formulario público con persistencia de datos ficticios, acceso por rol, candidatos, solicitudes, triaje de postulaciones, evaluaciones, dashboard, asistente Salmi y operación en k3s.

**Pendiente:** almacenamiento privado y retención de CV, RLS por usuario/asignación, transacciones e idempotencia del triaje, auditoría y notificaciones, Planner/M365, autenticación real (hoy es por correo, sin contraseña), E2E del flujo persistido y checklist de aceptación. El detalle está en [SPRINTS.md](docs/entregas/SPRINTS.md) y en el [Project #4](https://github.com/users/bulletformyvalentinefan/projects/4).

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
  API --> DB[(Supabase PostgreSQL)]
  API -->|interno| IA
  IA --> LLM[OpenRouter]

  CI[GitHub Actions] -->|imágenes arm64| GHCR[(GHCR)]
  GHCR --> K3S
```

### Componentes

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS y React Router | Portal público y consola interna. |
| Servicios | Node.js, Express y Zod | API REST, validación y reglas de negocio. |
| Asistente | Node.js, Express, Zod y LLM API | Pod interno `aquachile-asistente`: sanitiza el perfil y consulta OpenRouter con fallback nativo. |
| Datos | PostgreSQL en Supabase y migraciones SQL | Persistencia, evolución del esquema y datos de referencia. |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel y GHCR | Ejecución, enrutamiento, TLS y distribución de imágenes. |
| Calidad | Vitest, Testing Library, Supertest y GitHub Actions | Pruebas automatizadas e integración continua. |

## Flujo principal

1. **Envío de prueba:** se completa el formulario público solo con datos ficticios y, opcionalmente, un enlace ficticio de CV. Los datos enviados se guardan en la plataforma.
2. **Triaje:** un usuario con rol de analista revisa los datos ficticios y decide si la postulación continúa.
3. **Gestión:** la postulación aceptada se convierte en candidato y solicitud de evaluación.
4. **Evaluación:** el evaluador registra el resultado, las observaciones y la fecha. Guardar como `Completada` finaliza la solicitud; no hay cierre manual independiente.
5. **Seguimiento:** jefatura y administración consultan el estado del proceso y los indicadores.

El indicador **Evaluaciones completadas** cuenta evaluaciones `Completada`, no solicitudes cerradas sin evaluación. El campo JSON `finalizadas` conserva ese nombre en el contrato de la API.

La comprobación del flujo persistido y la publicación están descritas en el [checklist de aceptación](docs/entregas/ACEPTACION_MVP.md). La existencia del checklist no acredita que se haya ejecutado.

## API

La API REST expone servicios para salud, autenticación, postulaciones, candidatos, solicitudes, evaluaciones y dashboard. Las rutas internas requieren sesión y validan permisos por rol; el contrato detallado está en [requerimientos de backend](docs/backend/REQUERIMIENTOS_MVP.md).

## Seguridad y operación

- Sesión interna con permisos diferenciados por rol.
- Validación de esquemas, CORS restringido, rate limiting, cabeceras de seguridad y límite de tamaño de las solicitudes.
- Conexión TLS validada contra PostgreSQL de Supabase.
- Endpoints de salud y readiness para monitoreo del servicio.
- Secretos gestionados mediante Kubernetes Secrets, fuera del repositorio.
- Imágenes `linux/arm64` publicadas en GHCR y desplegadas en k3s.
- El asistente no recibe el contexto crudo del navegador: solo `solicitudId`; el backend autoriza y el pod sanitiza PII e prompt injection antes del LLM.
- Solo se usan datos ficticios; los tiers gratuitos no son aptos para PII real.

## Calidad y entrega

- **Frontend:** pruebas automatizadas con Vitest y Testing Library.
- **Backend:** pruebas automatizadas con Vitest y Supertest.
- **Asistente:** pruebas de sanitización, inyección, fallback y contrato.
- **Integración continua:** jobs independientes `Test Frontend`, `Test Backend` y `Test Asistente`; la publicación de imágenes requiere que todos pasen.
- **Despliegue:** imágenes versionadas en GHCR y manifiestos de Kubernetes versionados en el repositorio.

## Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación web React y sus pruebas. |
| `backend/` | API REST en Express, módulos de negocio y pruebas. |
| `asistente/` | Pod interno de Salmi: sanitización, prompts, LLM con fallback y pruebas. |
| `supabase/` | Migraciones, esquema y datos de referencia. |
| `k8s/` | Manifiestos de despliegue en k3s. |
| `docs/` | Arquitectura, requisitos, pruebas y operación. |
| `.github/` | Workflows de integración continua y publicación de imágenes. |

## Documentación

- [Arquitectura](docs/arquitectura/ARQUITECTURA.md)
- [Asistente Salmi](docs/asistente/ARQUITECTURA.md)
- [Política de datos del asistente](docs/asistente/POLITICA_DATOS.md)
- [Requerimientos de backend](docs/backend/REQUERIMIENTOS_MVP.md)
- [Especificación de requisitos](docs/frontend/ERS.md)
- [Cobertura de pruebas](docs/frontend/COBERTURA_TESTING.md)
- [Despliegue en k3s](docs/despliegue/K3S.md)
- [Base de datos y migraciones](supabase/README.md)

## Evolución

La arquitectura está preparada para incorporar integraciones con Microsoft 365, automatización documental, generación asistida de informes y analítica avanzada del proceso de selección.
