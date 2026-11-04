# Testing — frontend y backend

Actualizado: 03-11-2026. Este documento describe las pruebas que existen en el repositorio y cómo se ejecutan; no reemplaza los resultados de GitHub Actions.

La suite conserva reglas de negocio, permisos, seguridad y regresiones. Se
retiraron comprobaciones repetidas de textos, estilos y render de campos ya
cubiertos por flujos. No se busca un numero de tests ni cobertura del 100%.

`pnpm test` ejecuta los paquetes en serie para evitar conflictos de cache de
Vitest en el workspace. `pnpm build` comprueba los tres proyectos. Si pnpm no
esta en PATH, usar `corepack pnpm -r --workspace-concurrency=1 test` y
`corepack pnpm -r build`.

## Frontend

Framework: **Vitest** con **Testing Library** y **jsdom**.

```bash
pnpm --filter frontend test
pnpm --filter frontend test:coverage
```

Pruebas del frontend (el comando informa el conteo vigente):

| Archivo | Qué cubre |
|---|---|
| `src/App.test.tsx` | Rutas, navegación, sesión y 404 público |
| `src/components/EvaluacionSeccion.test.tsx` | Registro y edición de evaluaciones |
| `src/components/asistente/AsistenteWidget.test.tsx` | Widget público/interno, envío, contexto y errores |
| `src/components/asistente/AsistenteHistorial.test.tsx` | Widget con historial largo y envío HTTP real simulado |
| `src/components/BusquedaInput.test.tsx` | Debounce, navegación externa y desmontaje |
| `src/lib/useCarga.test.tsx` | Respuestas fuera de orden, errores obsoletos y recargas concurrentes |
| `src/lib/validaciones.test.ts` | Fecha de hoy en zona horaria de Chile |
| `src/pages/CandidatoFormPage.test.tsx` | Alta y edición de candidatos |
| `src/pages/CandidatosPage.test.tsx` | Listado y búsqueda de candidatos |
| `src/pages/InicioPage.test.tsx` | Dashboard e indicadores |
| `src/pages/LandingPage.test.tsx` | Enlaces principales del portal público |
| `src/pages/LoginPage.test.tsx` | Ingreso con correo |
| `src/pages/PostulacionesPage.test.tsx` | CV seguro, mensaje, paginación y revisión |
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

Pruebas del backend (el comando informa el conteo vigente):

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
| `src/modules/solicitudes/solicitudes.test.ts` | Transiciones, responsable, roles, finalizadas y conflictos concurrentes con SQL condicional |
| `src/modules/candidatos/candidatos.test.ts` | Traducción de correo duplicado, errores inesperados y recursos inexistentes |
| `src/paginacion.test.ts` | Validación HTTP de límites y SQL parametrizado con orden estable |
| `src/middleware/limitadores.test.ts` | Cuotas reales, cabeceras falsificadas, proxies autorizados e IPv6 |

## Asistente

Framework: **Vitest** con **Supertest** para el pod interno.

```bash
pnpm --filter asistente test
```

Pruebas del asistente (el comando informa el conteo vigente):

| Archivo | Qué cubre |
|---|---|
| `src/config.test.ts` | Token interno obligatorio en producción |
| `src/politicaPerfil.test.ts` | Sanitización de PII, secciones, identificadores y nombres |
| `src/guardrails.test.ts` | Salida, PII, recomendaciones y fugas de prompt |
| `src/llm.test.ts` | Fallback, 429, respuesta vacía y claves |
| `src/app.test.ts` | Contrato del pod, token interno, inyección y PII en mensajes |
| `src/prompt.test.ts` | Delimitadores maliciosos, presupuesto de contexto y ausencia de promesas de datos ficticios |

## CI

`.github/workflows/ci.yml` ejecuta tres jobs independientes:

Se activa en pushes a `main` y `mvp-fullstack`, pull requests y ejecuciones manuales.

1. **Test Frontend**: `pnpm --filter frontend test` y build.
2. **Test Backend**: `pnpm --filter backend test` y build.
3. **Test Asistente**: `pnpm --filter asistente test` y build.

`.github/workflows/docker-publish.yml` repite los tres jobs y solo publica las imágenes en GHCR cuando todos pasan.

El despliegue corre en k3s y se expone con Cloudflare Tunnel. El pod del asistente es interno (ClusterIP).
