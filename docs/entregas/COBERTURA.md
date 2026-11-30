# Cobertura de pruebas

> **Estado:** Vigente
> **Fecha:** 2026-11-30
> **Comandos:** `pnpm --filter backend test:coverage` · `pnpm --filter frontend test:coverage`

## Resultado

| Capa | Archivos | Pruebas | Líneas | Umbral | Reporte |
|---|---:|---:|---:|---:|---|
| Backend | 42 | 288 | **85,92%** | 85% | `backend/coverage/index.html` |
| Frontend | 53 | 291 | **85,15%** | 85% | `frontend/coverage/index.html` |
| Asistente | 7 | 58 | — | — | `pnpm --filter asistente test` |

Ambos proyectos fallan el comando si la cobertura de líneas baja de 85%.

## Qué mide cada reporte

- **Backend:** servicios, controladores, middleware, cliente Graph, worker y validaciones. Los repositorios SQL (`src/**/*.repository.ts`) y el entrypoint `server.ts` quedan fuera del umbral porque se validan contra Postgres con `supabase/seed.sql` y `backend/scripts/verificar-demo.mjs`, no con mocks de la capa de datos.
- **Frontend:** páginas, componentes, hooks, utilidades y clientes de API. Se excluyen `main.tsx` y los helpers de `src/test`.
- **Asistente:** suite independiente de sanitización, prompt injection, fallback y contrato del pod.

## Evidencia reproducible

```bash
pnpm install
pnpm --filter backend test:coverage
pnpm --filter frontend test:coverage
```

Los reportes HTML se abren desde `backend/coverage/index.html` y `frontend/coverage/index.html`. El resumen JSON queda en `coverage/coverage-summary.json` de cada proyecto.

## Escenarios funcionales cubiertos

- Login simulado, roles y rutas protegidas.
- Publicación de ofertas con ubicación, modalidad, funciones, requisitos, beneficios y sueldo; filtro público por categoría.
- Postulación pública con CV, validación de tipo/tamaño y carpeta privada por postulante.
- Aceptación de postulación, creación de solicitud, estados `Pendiente → En proceso → Finalizada` y cierre.
- Evaluación psicolaboral, competencias y validaciones de cierre.
- Descarga autenticada de documentos y rechazo sin sesión.
- OpenAPI: especificación, operationIds únicos y Swagger UI.
- Worker de Microsoft 365: carpeta, Planner, CV, entrevista, transcripción, correo y reconciliación.
