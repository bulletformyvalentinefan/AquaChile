# Testing — frontend y backend

Actualizado: 31-10-2026. Este documento describe las pruebas que existen en el repositorio y cómo se ejecutan; no reemplaza los resultados de GitHub Actions.

## Frontend

Framework: **Vitest** con **Testing Library** y **jsdom**.

```bash
pnpm --filter frontend test
pnpm --filter frontend test:coverage
```

Archivos actuales (12 archivos, 56 pruebas):

| Archivo | Qué cubre |
|---|---|
| `src/App.test.tsx` | Rutas, navegación y sesión |
| `src/components/EvaluacionSeccion.test.tsx` | Registro y edición de evaluaciones |
| `src/pages/CandidatoFormPage.test.tsx` | Alta y edición de candidatos |
| `src/pages/CandidatosPage.test.tsx` | Listado y búsqueda de candidatos |
| `src/pages/InicioPage.test.tsx` | Dashboard e indicadores |
| `src/pages/LandingPage.test.tsx` | Portal público |
| `src/pages/LoginPage.test.tsx` | Ingreso con correo |
| `src/pages/PostulacionesPage.test.tsx` | Bandeja de postulaciones |
| `src/pages/PostularPage.test.tsx` | Formulario público de postulación |
| `src/pages/SolicitudDetallePage.test.tsx` | Detalle de solicitud |
| `src/pages/SolicitudesPage.test.tsx` | Listado y filtros de solicitudes |
| `src/pages/SolicitudNuevaPage.test.tsx` | Creación de solicitudes |

Las pruebas usan la API simulada y no necesitan Supabase ni el backend en ejecución.

## Backend

Framework: **Vitest** con **Supertest**. Los repositorios se reemplazan por implementaciones en memoria, así que no se necesita una base de datos.

```bash
pnpm --filter backend test
```

Archivos actuales (4 archivos, 19 pruebas):

| Archivo | Qué cubre |
|---|---|
| `src/app.test.ts` | Salud, readiness, 404 y JSON inválido |
| `src/modules/dashboard/dashboard.test.ts` | Indicadores del dashboard |
| `src/modules/evaluaciones/evaluaciones.test.ts` | Registro y actualización de evaluaciones |
| `src/modules/postulaciones/postulaciones.test.ts` | Aceptar y rechazar postulaciones |

## CI

`.github/workflows/ci.yml` ejecuta dos jobs independientes:

1. **Test Frontend**: instala dependencias, ejecuta `pnpm --filter frontend test` y `pnpm --filter frontend build`.
2. **Test Backend**: instala dependencias, ejecuta `pnpm --filter backend test` y `pnpm --filter backend build`.

`.github/workflows/docker-publish.yml` repite ambos jobs y solo publica las imágenes en GHCR cuando los dos pasan.

El despliegue corre en k3s y se expone con Cloudflare Tunnel.
