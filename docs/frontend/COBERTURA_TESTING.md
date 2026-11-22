# Cobertura de testing — AquaChile

**Última verificación:** 2026-11-21.
**Alcance:** frontend React, backend Express y pod del asistente Salmi.
**Resultado:** 54 archivos y 241 pruebas en verde.

Este documento describe qué se prueba, con qué herramientas y cómo se ejecuta. No reemplaza los resultados de GitHub Actions ni certifica el flujo persistido de extremo a extremo.

## Resumen

| Paquete | Herramientas | Archivos | Pruebas |
|---|---|---|---|
| Frontend | Vitest, Testing Library, jsdom | 24 | 94 |
| Backend | Vitest, Supertest, repositorios en memoria | 23 | 112 |
| Asistente | Vitest, Supertest | 7 | 35 |
| **Total** | | **54** | **241** |

```bash
pnpm -r --workspace-concurrency=1 test
```

También se puede ejecutar por paquete:

```bash
pnpm --filter frontend test
pnpm --filter backend test
pnpm --filter asistente test
```

## Frontend

Framework: **Vitest** con **Testing Library** y **jsdom**. Las llamadas HTTP se reemplazan con `vi.mock`; no se necesita Supabase ni el backend en ejecución.

```bash
pnpm --filter frontend test
pnpm --filter frontend test:watch
pnpm --filter frontend test:coverage
```

| Archivo | Qué cubre |
|---|---|
| `src/App.test.tsx` | Rutas, navegación, sesión y 404 público. |
| `src/components/EvaluacionSeccion.test.tsx` | Registro y edición de evaluaciones. |
| `src/components/asistente/AsistenteWidget.test.tsx` | Widget público/interno, envío, contexto y errores. |
| `src/components/asistente/AsistenteHistorial.test.tsx` | Historial largo y envío HTTP simulado. |
| `src/components/BusquedaInput.test.tsx` | Debounce, navegación externa y desmontaje. |
| `src/lib/useCarga.test.tsx` | Respuestas fuera de orden, errores obsoletos y recargas concurrentes. |
| `src/lib/validaciones.test.ts` | Fecha de Chile, teléfonos y formato enviado a la API. |
| `src/lib/expedientes.test.ts` | Agrupación por responsable, mes y postulante. |
| `src/pages/CandidatoFormPage.test.tsx` | Alta, edición, validaciones y permisos. |
| `src/pages/CandidatosPage.test.tsx` | Listado, búsqueda, paginación y roles. |
| `src/pages/InicioPage.test.tsx` | Dashboard, indicadores, errores y reintento. |
| `src/pages/LandingPage.test.tsx` | Enlaces principales del portal público. |
| `src/pages/LoginPage.test.tsx` | Ingreso por correo y redirección con sesión. |
| `src/pages/PostulacionesPage.test.tsx` | CV seguro, mensaje, paginación y triaje. |
| `src/pages/PostularPage.test.tsx` | Formulario público, validaciones y consentimiento. |
| `src/pages/PlannerPage.test.tsx` | Tablero, filtros y movimiento de etapas. |
| `src/pages/ArchivosPage.test.tsx` | Carpetas, carga y descarga de documentos. |
| `src/pages/SolicitudDetallePage.test.tsx` | Detalle, gestión y evaluación. |
| `src/pages/SolicitudesPage.test.tsx` | Listado, filtros y enlaces. |
| `src/pages/SolicitudNuevaPage.test.tsx` | Creación de solicitudes y validaciones. |
| `src/pages/AsistentePage.test.tsx` | Pantalla del asistente interno. |
| `src/components/m365/PanelesM365.test.tsx` | Paneles de Planner, SharePoint y Teams. |
| `src/pages/M365Page.test.tsx` | Configuración del workspace y prueba de conexión. |

Convenciones: `docs/GUIA_TESTS.md`. Reporte HTML: `frontend/coverage/index.html`.

## Backend

Framework: **Vitest** con **Supertest**. Los repositorios se reemplazan por implementaciones en memoria, así que no se necesita una base de datos.

```bash
pnpm --filter backend test
```

| Archivo | Qué cubre |
|---|---|
| `src/app.test.ts` | Salud, readiness, 404 y JSON inválido. |
| `src/config.test.ts` | Validación de variables y token del asistente en producción. |
| `src/modules/dashboard/dashboard.test.ts` | Indicadores del dashboard. |
| `src/modules/evaluaciones/evaluaciones.test.ts` | Registro, actualización y permisos. |
| `src/modules/postulaciones/postulaciones.test.ts` | Aceptar, rechazar y conversión a candidato/solicitud. |
| `src/modules/documentos/documentos.test.ts` | Carga, formatos, límite de 5 MB y descarga. |
| `src/modules/documentos/documentos.extraer.test.ts` | Extracción de texto de PDF, Word y Excel. |
| `src/modules/m365/graph.client.test.ts` | Token, reintentos, paginación y errores de Graph. |
| `src/modules/m365/m365.test.ts` | Workspace, lecturas, sincronización y acciones M365. |
| `src/modules/m365/m365.worker.test.ts` | Outbox, reintentos y sync de Planner. |
| `src/modules/notificaciones/notificaciones.test.ts` | Plantillas, cola, envío y reintento. |
| `src/modules/s1/s1.test.ts` | Requisiciones, aprobación y perfiles versionados. |
| `src/modules/expediente/expediente.test.ts` | Expediente y permisos de jefatura. |
| `src/modules/portal/portal.test.ts` | Token, estado y derechos del candidato. |
| `src/modules/asistente/asistente.test.ts` | Contrato interno/público, contexto y PII. |
| `src/modules/asistente/asistente.cliente.test.ts` | Timeout, errores y fallback del cliente interno. |
| `src/modules/candidatos/candidatos.test.ts` | Validaciones, duplicados y recursos inexistentes. |
| `src/modules/candidatos/candidatos.repository.test.ts` | Búsqueda por correo e índices. |
| `src/modules/solicitudes/solicitudes.test.ts` | Transiciones, responsable, roles y conflictos. |
| `src/modules/solicitudes/solicitudes.planner.test.ts` | Movimiento de etapas y fecha de entrevista. |
| `src/modules/usuarios/usuarios.repository.test.ts` | Búsqueda por correo e índices. |
| `src/paginacion.test.ts` | Límites, orden estable y SQL parametrizado. |
| `src/middleware/limitadores.test.ts` | Cuotas, proxies autorizados, IPv6 y cabeceras falsificadas. |

## Asistente

Framework: **Vitest** con **Supertest** para el pod interno.

```bash
pnpm --filter asistente test
```

| Archivo | Qué cubre |
|---|---|
| `src/app.test.ts` | Contrato del pod, token interno, inyección y PII. |
| `src/config.test.ts` | Token interno obligatorio en producción. |
| `src/politicaPerfil.test.ts` | Sanitización de PII, secciones, identificadores y nombres. |
| `src/guardrails.test.ts` | Salida, PII, recomendaciones y fugas de prompt. |
| `src/llm.test.ts` | Fallback, 429, respuesta vacía y claves. |
| `src/prompt.test.ts` | Delimitadores maliciosos, presupuesto de contexto y promesas. |

## Integración continua

`.github/workflows/ci.yml` ejecuta tres jobs independientes en pushes a `main` y `mvp-fullstack`, pull requests y ejecuciones manuales:

1. **Test Frontend:** pruebas y build.
2. **Test Backend:** pruebas y build.
3. **Test Asistente:** pruebas y build.

`docker-publish.yml` repite los tres jobs y solo publica imágenes en GHCR cuando todos pasan.

## Límites

- Las pruebas de frontend usan API simulada; no verifican el flujo persistido real.
- Las pruebas de backend usan repositorios en memoria; no ejecutan las migraciones ni RLS de Supabase.
- No hay suite E2E con navegador contra el entorno desplegado.
- La cobertura numérica se mide, pero no se exige un umbral mínimo.
