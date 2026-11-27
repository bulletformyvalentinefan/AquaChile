<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Arquitectura · AquaChile</h1>

<p align="center">
  Plataforma de reclutamiento y evaluación psicolaboral desplegada en k3s con datos ficticios.
</p>

---

## 1. Visión general

AquaChile evalúa candidatos mediante un flujo que hoy vive disperso entre formularios, correo, Excel y carpetas. La plataforma centraliza ese proceso en una aplicación web:

1. Un postulante envía sus antecedentes por el portal público.
2. Un analista revisa la postulación y la convierte en candidato y solicitud.
3. Un evaluador registra la evaluación psicolaboral.
4. Jefatura y administración consultan el avance y los indicadores.

La aplicación **no es un portal oficial de AquaChile** y solo admite datos ficticios.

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
- Microsoft Graph es opcional: solo se usa si el workspace está configurado en `/m365`.
- Flux reconcilia los manifiestos de `k8s/` y actualiza las imágenes publicadas en Zot.

## 3. Stack

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Experiencia | React 19, TypeScript, Vite, Tailwind CSS, React Router | Portal público y consola interna. |
| Servicios | Node.js, Express 5, Zod | API REST, validación y reglas de negocio. |
| Asistente | Node.js, Express, Zod, OpenCode Go y OpenRouter | Sanitiza el perfil y responde con fallback nativo. |
| Datos | PostgreSQL en Supabase, migraciones SQL | Persistencia y evolución del esquema. |
| Integraciones | Microsoft Graph app-only | Planner, SharePoint, Teams y Exchange (opcional por workspace). |
| Infraestructura | k3s, Traefik, Cloudflare Tunnel, Zot, Flux | Ejecución, enrutamiento, TLS y distribución. |
| Calidad | Vitest, Testing Library, Supertest, Jenkins | Pruebas automatizadas e integración continua. |

## 4. Estructura del repositorio

| Directorio | Contenido |
|---|---|
| `frontend/` | Aplicación React y sus pruebas. |
| `backend/` | API Express, módulos de negocio y pruebas. |
| `asistente/` | Pod interno de Salmi. |
| `supabase/` | Migraciones, seed y configuración del CLI. |
| `k8s/` | Manifiestos de despliegue. |
| `clusters/` | Bootstrap de Flux. |
| `docs/` | Arquitectura, producto, operación y entregables. |
| `.github/` | Integración continua y publicación de imágenes. |

## 5. Modelo de datos

El esquema versionado vive en [`supabase/migrations/`](../../supabase/migrations). Tablas principales:

| Tabla | Contenido |
|---|---|
| `usuarios` | Cuentas ficticias y rol (`admin`, `analista`, `evaluador`, `jefatura`). |
| `candidatos` | Personas registradas por el equipo interno. |
| `solicitudes` | Evaluaciones solicitadas, estado, responsable y etapa del Planner. |
| `evaluaciones` | Resultado, observaciones, fecha y estado (`Borrador`/`Completada`). |
| `postulaciones` | Envíos del portal público y su triaje. |
| `documentos` | CV, entrevista e informe; metadatos y enlace a SharePoint (sin binario en Postgres). |
| `conversaciones` | Historial del asistente interno. |
| `workspace_m365` | Workspace, remitente y cursor delta de Microsoft 365. |
| `sync_outbox` | Cola de operaciones M365 con reintentos. |

Reglas vigentes:

- Los IDs son UUID de punta a punta.
- Completar una evaluación deja la solicitud en `Entrevista Realizada`; el cierre ocurre al moverla a `Informe enviado`.
- Una solicitud `En proceso` debe conservar responsable.
- RLS está habilitado en todas las tablas, pero sin políticas: la Data API de Supabase queda denegada y solo el backend (conexión Postgres) accede. La migración `20261123200000_endurecer_rls_e_indices.sql` completa las tablas de S1 que habían quedado sin RLS.
- Los documentos se limitan a 5 MB y a formatos por tipo: `.pdf` para CV, `.doc`/`.docx` para entrevista y `.xls`/`.xlsx` para informe.
- Los archivos se suben a SharePoint; Postgres guarda metadatos, enlace y texto extraído. La descarga exige sesión y redirige al enlace de SharePoint.

## 6. Roles y permisos

| Rol | Alcance |
|---|---|
| `admin` | Operación completa y configuración. |
| `analista` | Operación completa de reclutamiento. |
| `evaluador` | Solo las solicitudes asignadas (`responsable_id`). |
| `jefatura` | Sus requisiciones (`solicitante_id`) y métricas agregadas sin nombres. |

El panel (`/panel`) adapta indicadores y listas al rol: global para admin/analista, asignado para evaluador y requisiciones propias para jefatura. Las APIs de solicitudes, candidatos, postulaciones, estadísticas, usuarios y asistente aplican el mismo alcance en el servidor.

La UI oculta acciones con `puede()` en `frontend/src/context/SesionContext.tsx` y bloquea rutas con `RutaPermitida`; el backend vuelve a validar con `exigirRol` y las comprobaciones de alcance. Nunca se confía solo en el navegador.

## 7. Flujo principal

1. **Postulación:** formulario público con consentimiento, honeypot y rate limit.
2. **Triaje:** el analista acepta o rechaza. Aceptar crea candidato y solicitud.
3. **Gestión:** se asigna responsable, se ajustan observaciones y se mueve la etapa del Planner.
4. **Evaluación:** el evaluador registra fecha, resultado, observaciones y estado.
5. **Cierre:** al mover la solicitud a `Informe enviado` se finaliza el proceso y se envía el informe; completar la evaluación solo deja `Entrevista Realizada`.
6. **Seguimiento:** el dashboard calcula candidatos, pendientes, en proceso y evaluaciones completadas.

## 8. Seguridad y operación

- Sesión de demostración por correo, sin contraseña ni JWT. **No apta para producción.**
- Validación de entrada con Zod y límite de body de 100 KB.
- CORS restringido; en producción no se necesitan cabeceras porque frontend y API comparten dominio.
- Rate limiting en login, postulación pública y asistente.
- Helmet, honeypot y descarga de documentos con sesión.
- Secretos en Kubernetes Secrets, fuera del repositorio.
- TLS validado contra la CA de Supabase (`backend/certs/`).
- Datos exclusivamente ficticios.

## 9. Límites y pendientes

| Pendiente | Impacto |
|---|---|
| Autenticación real con contraseña/JWT | La sesión actual se puede falsificar con un UUID. |
| RLS por usuario/asignación | El backend tiene acceso privilegiado a toda la base. |
| Supabase Storage y retención | Los archivos viven en SharePoint; falta política de purga y auditoría de accesos. |
| Auditoría y notificaciones | Hay historial por solicitud y en el expediente; faltan avisos persistentes y auditoría de accesos. |
| Integración M365 | Lectura y escritura implementadas; faltan validación con tenant real, SSO, plantillas/cell mapping e importación delta. |
| Pruebas E2E del flujo persistido | La suite actual es de componentes y API. |

## 10. Documentación relacionada

- [README principal](../../README.md)
- [Frontend](../../frontend/README.md)
- [Backend](../../backend/README.md)
- [Base de datos](../../supabase/README.md)
- [Despliegue en k3s](../despliegue/K3S.md)
- [Integración M365](../producto-m365/PRODUCTO_M365.md)
- [Estado del producto](../ESTADO.md)
