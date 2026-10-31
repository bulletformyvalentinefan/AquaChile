<p align="center">
  <img src="frontend/public/img/aquachilemarca.png" alt="AquaChile" width="200">
</p>

<h1 align="center">Reclutamiento y Evaluación Psicolaboral</h1>

<p align="center">
  Plataforma para gestionar el ciclo completo de postulación, selección y evaluación psicolaboral.
</p>

<p align="center">
  <a href="https://aquachile.plop.blog">Plataforma en operación</a> ·
  <a href="docs/README.md">Documentación</a> ·
  <a href="docs/despliegue/K3S.md">Operación</a>
</p>

---

## Visión general

La plataforma centraliza el proceso de reclutamiento y evaluación psicolaboral de AquaChile en un solo flujo digital. Conecta el portal público de postulaciones con la operación interna: triaje de antecedentes, gestión de candidatos, creación de solicitudes, registro de evaluaciones y seguimiento mediante indicadores.

Está diseñada para equipos de reclutamiento, evaluación y jefatura, con permisos diferenciados por rol y trazabilidad del proceso.

## Capacidades principales

| Área | Capacidad |
|---|---|
| Captación | Portal público de empleo, postulación en línea, consentimiento y adjunto de CV. |
| Triaje | Bandeja de postulaciones, aceptación o rechazo y conversión a candidato y solicitud. |
| Candidatos | Registro, edición, búsqueda y consulta de antecedentes. |
| Solicitudes | Creación, asignación de responsable, estados, filtros y seguimiento. |
| Evaluaciones | Registro de fecha, resultado, observaciones y actualización de la evaluación. |
| Analítica | Dashboard con indicadores del proceso de reclutamiento y evaluación. |
| Acceso | Sesión interna y permisos por rol: administrador, analista, evaluador y jefatura. |

## Roles y responsabilidades

| Rol | Alcance |
|---|---|
| Administrador | Operación completa de la plataforma. |
| Analista | Revisión de postulaciones, gestión de candidatos y creación de solicitudes. |
| Evaluador | Registro y actualización de evaluaciones psicolaborales. |
| Jefatura | Consulta y seguimiento del proceso. |

## Arquitectura

```mermaid
flowchart LR
  U[Usuarios] --> CF[Cloudflare Tunnel]

  subgraph K3S[k3s · Oracle Cloud]
    T[Traefik Ingress]
    WEB[Frontend React]
    API[API Express]
  end

  CF --> T
  T -->|/| WEB
  T -->|/api| API
  API --> DB[(Supabase PostgreSQL)]

  CI[GitHub Actions] -->|imágenes arm64| GHCR[(GHCR)]
  GHCR --> K3S
```

### Componentes

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS y React Router | Portal público y consola interna. |
| Servicios | Node.js, Express y Zod | API REST, validación y reglas de negocio. |
| Datos | PostgreSQL en Supabase y migraciones SQL | Persistencia, evolución del esquema y datos de referencia. |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel y GHCR | Ejecución, enrutamiento, TLS y distribución de imágenes. |
| Calidad | Vitest, Testing Library, Supertest y GitHub Actions | Pruebas automatizadas e integración continua. |

## Flujo operativo

1. **Postulación:** la persona completa el formulario público y adjunta su CV.
2. **Triaje:** el equipo de reclutamiento revisa la postulación y decide si continúa.
3. **Gestión:** la postulación aceptada se convierte en candidato y solicitud de evaluación.
4. **Evaluación:** el evaluador registra el resultado, las observaciones y la fecha.
5. **Seguimiento:** jefatura y administración consultan el estado del proceso y los indicadores.

## API

La API REST expone servicios para salud, autenticación, postulaciones, candidatos, solicitudes, evaluaciones y dashboard. Las rutas internas requieren sesión y validan permisos por rol; el contrato detallado está en [requerimientos de backend](docs/backend/REQUERIMIENTOS_MVP.md).

## Seguridad y operación

- Sesión interna con permisos diferenciados por rol.
- Validación de esquemas, CORS restringido, rate limiting, cabeceras de seguridad y límite de tamaño de las solicitudes.
- Conexión TLS validada contra PostgreSQL de Supabase.
- Endpoints de salud y readiness para monitoreo del servicio.
- Secretos gestionados mediante Kubernetes Secrets, fuera del repositorio.
- Imágenes `linux/arm64` publicadas en GHCR y desplegadas en k3s.

## Calidad y entrega

- **Frontend:** 12 archivos de pruebas y 56 pruebas automatizadas con Vitest y Testing Library.
- **Backend:** 4 archivos de pruebas y 19 pruebas automatizadas con Vitest y Supertest.
- **Integración continua:** jobs independientes `Test Frontend` y `Test Backend`; la publicación de imágenes requiere que ambos pasen.
- **Despliegue:** imágenes versionadas en GHCR y manifiestos de Kubernetes versionados en el repositorio.

## Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación web React y sus pruebas. |
| `backend/` | API REST en Express, módulos de negocio y pruebas. |
| `supabase/` | Migraciones, esquema y datos de referencia. |
| `k8s/` | Manifiestos de despliegue en k3s. |
| `docs/` | Arquitectura, requisitos, pruebas y operación. |
| `.github/` | Workflows de integración continua y publicación de imágenes. |

## Documentación

- [Arquitectura](docs/arquitectura/ARQUITECTURA.md)
- [Requerimientos de backend](docs/backend/REQUERIMIENTOS_MVP.md)
- [Especificación de requisitos](docs/frontend/ERS.md)
- [Cobertura de pruebas](docs/frontend/COBERTURA_TESTING.md)
- [Despliegue en k3s](docs/despliegue/K3S.md)
- [Base de datos y migraciones](supabase/README.md)

## Evolución

La arquitectura está preparada para incorporar integraciones con Microsoft 365, automatización documental, generación asistida de informes y analítica avanzada del proceso de selección.
