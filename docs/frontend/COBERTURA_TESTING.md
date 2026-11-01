# Testing — frontend y backend

Actualizado: 31-10-2026. Este documento describe las pruebas que existen en el repositorio y cómo se ejecutan; no reemplaza los resultados de GitHub Actions.

## Frontend

Framework: **Vitest** con **Testing Library** y **jsdom**.

```bash
pnpm --filter frontend test
pnpm --filter frontend test:coverage
```

Archivos actuales (14 archivos, 66 pruebas):

| Archivo | Qué cubre |
|---|---|
| `src/App.test.tsx` | Rutas, navegación, sesión y 404 público |
| `src/components/EvaluacionSeccion.test.tsx` | Registro y edición de evaluaciones |
| `src/components/asistente/AsistenteWidget.test.tsx` | Widget público/interno, envío, contexto y errores |
| `src/lib/validaciones.test.ts` | Fecha de hoy en zona horaria de Chile |
| `src/pages/CandidatoFormPage.test.tsx` | Alta y edición de candidatos |
| `src/pages/CandidatosPage.test.tsx` | Listado y búsqueda de candidatos |
| `src/pages/InicioPage.test.tsx` | Dashboard e indicadores |
| `src/pages/LandingPage.test.tsx` | Portal público e imágenes optimizadas |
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

Archivos actuales (8 archivos, 35 pruebas):

| Archivo | Qué cubre |
|---|---|
| `src/app.test.ts` | Salud, readiness, 404 y JSON inválido |
| `src/config.test.ts` | Token del asistente obligatorio en producción |
| `src/modules/dashboard/dashboard.test.ts` | Indicadores del dashboard |
| `src/modules/evaluaciones/evaluaciones.test.ts` | Registro y actualización de evaluaciones |
| `src/modules/postulaciones/postulaciones.test.ts` | Aceptar y rechazar postulaciones |
| `src/modules/asistente/asistente.test.ts` | Contrato interno/público, contexto por `solicitudId`, enmascarado de nombres y errores |
| `src/modules/candidatos/candidatos.repository.test.ts` | Búsqueda de correo por el índice |
| `src/modules/usuarios/usuarios.repository.test.ts` | Búsqueda de correo por el índice |

## Asistente

Framework: **Vitest** con **Supertest** para el pod interno.

```bash
pnpm --filter asistente test
```

Archivos actuales (6 archivos, 34 pruebas):

| Archivo | Qué cubre |
|---|---|
| `src/config.test.ts` | Token interno obligatorio en producción |
| `src/conocimiento.test.ts` | FAQ público sin promesas de carga ni lista duplicada de vacantes |
| `src/politicaPerfil.test.ts` | Sanitización de PII, secciones, identificadores y nombres |
| `src/guardrails.test.ts` | Salida, PII, recomendaciones y fugas de prompt |
| `src/llm.test.ts` | Fallback, 429, respuesta vacía y claves |
| `src/app.test.ts` | Contrato del pod, token interno, inyección y PII en mensajes |

## CI

`.github/workflows/ci.yml` ejecuta tres jobs independientes:

1. **Test Frontend**: `pnpm --filter frontend test` y build.
2. **Test Backend**: `pnpm --filter backend test` y build.
3. **Test Asistente**: `pnpm --filter asistente test` y build.

`.github/workflows/docker-publish.yml` repite los tres jobs y solo publica las imágenes en GHCR cuando todos pasan.

El despliegue corre en k3s y se expone con Cloudflare Tunnel. El pod del asistente es interno (ClusterIP).
