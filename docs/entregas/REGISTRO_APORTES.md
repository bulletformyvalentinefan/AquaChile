# Registro de aportes por persona

Registro de lo que cada integrante cambió en el repositorio, separado del historial crudo de commits. Complementa el [`CHANGELOG.md`](../../CHANGELOG.md) y los issues `[SPRINT-N]` del Project #4.

**Corte:** 2026-11-01.
**Fuente:** `git log --all --no-merges`, PRs de `bulletformyvalentinefan/AquaChileAPI` y revisión del árbol de `origin/main` (`36d3731`).
**Criterio:** se cuenta el aporte por funcionalidad entregada y evidencia, no por número de commits ni por líneas cambiadas. Los merges no se cuentan. Las identidades se normalizaron con [`.mailmap`](../../.mailmap).

---

## 1. Identidades canónicas

| Persona | Rol | Identidades en Git | Commits totales | Commits en la entrega actual |
|---|---|---|---|---|
| **Vicente Herrera** | Líder técnico / arquitectura / implementación | `cafesincuchara`, `bulletformyvalentinefan` | 252 | 46 |
| **Nicolás Irarrazabal** | Analista programador | `nicolasirarrazabal`, `NicolasIrarrazabal`, `nicolas irarrazabal` | 51 | 13 |
| **Jeremy** | Administrador de base de datos | `jereib` | 11 | 10 |

**Entrega actual** = commits desde el 2026-10-28, cuando se consolidó el monorepo Express que está en `main`. Los commits anteriores incluyen el prototipo y la API Go, que se conservan como precedente pero no están en el árbol actual.

> `cafesincuchara` y `bulletformyvalentinefan` son la misma cuenta de GitHub. La API de GitHub confirma que el autor de los commits de `cafesincuchara` es `bulletformyvalentinefan`. No son dos personas.

---

## 2. Resumen de aportes

| Persona | Áreas principales | Issues principales | Evidencia destacada |
|---|---|---|---|
| **Vicente Herrera** | Fundaciones, prototipo, API Go, pivote Express, auth demo, candidatos, postulaciones, migraciones, portal, Salmi, k3s, CI, UI y documentación | ARQ-01 a ARQ-06, DB-02/03/06, DEV-01 a DEV-08, IA-01/02, OPS-01/02, UI-01, DOC-01 | PRs #1, #23, #28 a #41; commits `4cc8593`, `6261408`, `87e0925`, `8bd6c59`, `fe1dc23` |
| **Nicolás Irarrazabal** | Monorepo, Express, esquema/seed, módulos backend, solicitudes, frontend base, pruebas y exploración Go | DEV-01/02/04, ARQ-02/03, DB-02 | Commits `9240ab1`, `4f9533e`, `c3d1c63`, `fa85675`, `9805625`, `a5708c4` |
| **Jeremy** | Evaluaciones, dashboard y corrección de migraciones | DEV-06/07, DB-01/02 | PR #36; commits `a66fcc2`, `3901e3d`, `9fd4433`, `2169931`, `705233f` |

---

## 3. Vicente Herrera — 252 commits totales, 46 en la entrega actual

**Periodo:** 2026-09-28 → 2026-10-31.

### 3.1 Fundaciones y prototipo (Sprint 0)

- ERS v2, cobertura de testing y reorganización de documentación.
- Prototipo Vite + React + TypeScript + Tailwind, dominio tipado, store y 9 vistas.
- Esquema Supabase, seed ficticio, capa de datos y RLS demo.
- CI inicial de pruebas/build.
- Matriz de alcance ARQ-01 y separación MVP/M365.

**Commits representativos:** `2026-09-29` (ERS/docs), `2026-10-05` (prototipo/datos/CI), `4f7...` (alcance, PR #23).

### 3.2 API Go (Sprint 1, precedente no vigente)

- 181 commits del 19-20-oct: configuración, HTTP, request ID, logging, recovery, CORS, healthchecks, auth JWT/JWKS, dominio, store Postgres, pruebas y E2E.
- Este trabajo se reemplazó por Express el 28-oct. **No está en el árbol actual**; se conserva como precedente técnico.

### 3.3 Pivote y MVP fullstack (Sprint 2)

| Área | Cambios | Commits representativos |
|---|---|---|
| Auth demo | Login por correo, sesión persistente, `x-usuario-id`, permisos por rol | `4cc8593`, `6820349`, `757057f` |
| Candidatos | Listado, formulario, cliente API, validaciones | `72f22af`, `42e8adc`, `a477df2`, `943e38d` |
| Postulaciones | Tabla, API pública, formulario, consentimiento, triaje | `6261408`, `022938c` |
| Evaluaciones y dashboard | Ajustes de reglas, trigger, dashboard y reintentos | `36f5688`, `20a5047`, `1a732fa`, `0fb10bc`, `59e4c7f` |
| Supabase | Migraciones versionadas, seed, limpieza y documentación | `87e0925`, `18c9e81`, `2f08fba` |
| Portal y UI | Landing, vacantes, formulario, rediseño editorial y assets | `8eb76b7`, `8061af1`, `43c03df`, `32cfe85`, `0c29ca9` |
| Salmi | Servicio, guardrails, fallback y widget con contexto de ficha | `fe1dc23`, `1587711`, `b5bb3b6` |
| Despliegue y CI | k3s, GHCR, Cloudflare Tunnel, CI por paquete y retiro de Vercel | `8bd6c59`, `ffd1d9c` |
| Pruebas | Suite de candidatos, solicitudes, login, evaluaciones y dashboard | `caf2e37`, `ed77ae2`, `967e7d1`, `59e4c7f`, `1a732fa` |
| Documentación | README de producto, K3S, migraciones y asistente | `e8551f5`, `2f08fba`, `43c03df` |

### 3.4 Cómo leer sus 252 commits

No todos pesan igual: 181 corresponden a la API Go del 19-20-oct, reemplazada por Express. La entrega actual son **46 commits** desde el 28-oct, concentrados en el MVP fullstack, Salmi y el despliegue.

---

## 4. Nicolás Irarrazabal — 51 commits totales, 13 en la entrega actual

**Periodo:** 2026-10-19 → 2026-10-28.

### 4.1 Commits de la línea Express actual (13)

| SHA | Fecha | Cambio | Archivos clave | Issues |
|---|---|---|---|---|
| `05d522e` | 2026-10-28 | Reestructura el proyecto desde cero con Vite, Supabase y Vitest; introduce la API Go | `backend/cmd`, `backend/internal`, `frontend/`, CI | ARQ-02, DEV-02 |
| `fc248a1` | 2026-10-28 | Carpeta automática del candidato en Supabase Storage | `src/components/CarpetaCandidato.tsx`, `scripts/` | DEV-03 (precedente) |
| `9240ab1` | 2026-10-28 | Reorganiza el repositorio como monorepo `frontend` + `backend` | estructura raíz, `pnpm-workspace.yaml` | ARQ-02, DEV-02 |
| `2f40ada` | 2026-10-28 | Agrega esquema y datos ficticios | `database/schema.sql`, `database/seed.sql` | DB-02 |
| `4f9533e` | 2026-10-28 | Configura Express, conexión PostgreSQL y manejo de errores | `backend/src/config.ts`, `db.ts`, `errores.ts` | DEV-02, ARQ-02 |
| `c3d1c63` | 2026-10-28 | Agrega módulos de usuarios, candidatos, evaluaciones y dashboard | `backend/src/modules/*`, `middleware/sesion.ts` | DEV-01, DEV-04, DEV-06, DEV-07 |
| `fa85675` | 2026-10-28 | Agrega API REST de solicitudes | `backend/src/modules/solicitudes/*` | DEV-04 |
| `ebe5d2c` | 2026-10-28 | Agrega pruebas de la API y del repositorio de solicitudes | `solicitudes.test.ts`, `solicitudes.repository.test.ts` | DEV-04, DEV-08 |
| `73cad30` | 2026-10-28 | Agrega base de la interfaz y cliente de la API | `frontend/src/api/*`, `Layout.tsx`, `ui.tsx`, `index.css` | DEV-02, DEV-04 |
| `fe0e3d4` | 2026-10-28 | Agrega vistas de inicio, candidatos, ingreso y evaluación | `InicioPage.tsx`, `CandidatosPage.tsx`, `LoginPage.tsx`, `EvaluacionSeccion.tsx` | DEV-01, DEV-04, DEV-06 |
| `9805625` | 2026-10-28 | Agrega listado, formulario y detalle de solicitudes | `SolicitudesPage.tsx`, `SolicitudNuevaPage.tsx`, `SolicitudDetallePage.tsx` | DEV-04 |
| `7d8cfd4` | 2026-10-28 | Agrega pruebas de solicitudes, cliente y rutas | `App.test.tsx`, `cliente.test.ts`, `validaciones.test.ts` | DEV-08 |
| `a5708c4` | 2026-10-28 | Actualiza README y CI para el monorepo | `README.md`, `.github/workflows/ci.yml` | OPS-02 |

**Lectura:** Nicolás dejó la base del monorepo y del backend Express, el esquema/seed inicial, la API de solicitudes, las vistas principales y las primeras pruebas. Es el aporte que más se detalla porque concentra 13 commits en la línea vigente.

### 4.2 Trabajo previo (38 commits, no vigente)

| Bloque | Commits | Qué hizo | Estado |
|---|---|---|---|
| API Go | 24 | Config, HTTP, auth JWT/JWKS, dominio, store Postgres, métricas, pruebas de aceptación y E2E | Reemplazado por Express el 28-oct |
| Frontend demo | 13 | Planner, Triaje, Bandeja, Archivos, Métricas, CSV, accesibilidad, sesión demo y métricas reales | Reemplazado por la app actual |
| Demo sin login | 1 | Fija una demo sin login ni servicios externos | Histórico |

**No se le atribuye** el código Go como parte de la entrega actual: fue un precedente valioso, pero el árbol vigente es Express. Su aporte vigente es el monorepo, el backend Express, el esquema/seed, solicitudes, vistas y pruebas.

---

## 5. Jeremy — 11 commits totales, 10 en la entrega actual

**Periodo:** 2026-10-21 → 2026-10-30.

| SHA | Fecha | Cambio | Archivos clave | Issues |
|---|---|---|---|---|
| `4a2f30c` | 2026-10-21 | Corrige errores en migraciones y ajusta archivos SQL | `supabase/migrations/*`, `supabase/policies_demo.sql` | DB-01, DB-02 |
| `a66fcc2` | 2026-10-30 | Agrega tabla de evaluaciones, seed y modelo entidad-relación | `database/schema.sql`, `database/seed.sql`, `database/README.md` | DEV-06, DB-02 |
| `3901e3d` | 2026-10-30 | Agrega modelo y repositorio de evaluaciones | `evaluaciones.model.ts`, `evaluaciones.repository.ts` | DEV-06 |
| `9fd4433` | 2026-10-30 | Implementa servicio, rutas y reglas de negocio | `evaluaciones.service.ts`, `evaluaciones.controller.ts`, `evaluaciones.routes.ts` | DEV-06 |
| `9cd8a39` | 2026-10-30 | Cubre reglas de negocio y permisos con pruebas | `evaluaciones.test.ts` | DEV-06, DEV-08 |
| `916c50e` | 2026-10-30 | Agrega tipos y cliente de la API en el frontend | `api/evaluaciones.ts`, `lib/types.ts`, `lib/catalogos.ts` | DEV-06 |
| `2169931` | 2026-10-30 | Agrega sección de evaluación y permisos | `EvaluacionSeccion.tsx`, `SesionContext.tsx`, `SolicitudDetallePage.tsx` | DEV-06 |
| `03071c6` | 2026-10-30 | Cubre formulario y estados de la sección | `EvaluacionSeccion.test.tsx` | DEV-06, DEV-08 |
| `705233f` | 2026-10-30 | Agrega indicadores calculados en SQL | `dashboard.repository.ts`, `dashboard.routes.ts`, `dashboard.test.ts` | DEV-07, DB-06 |
| `be1da75` | 2026-10-30 | Muestra indicadores y últimas solicitudes | `InicioPage.tsx`, `api/dashboard.ts` | DEV-07 |
| `c4eec74` | 2026-10-30 | Agrega configuración para Render y Vercel | `render.yaml`, `frontend/vercel.json`, `README.md` | OPS-02, ARQ-06 (reemplazado por k3s) |

**Lectura:** Jeremy entregó el módulo completo de evaluaciones (datos, backend, frontend, permisos y pruebas) y el dashboard con indicadores SQL. Su corrección de migraciones del 21-oct fue un antecedente; el esquema vigente se versionó después en `supabase/migrations`. La configuración Render/Vercel fue reemplazada por k3s.

---

## 6. Trabajo que no está en la entrega actual

Para no inflar el registro, se separa lo que existe en el historial pero no en `main`:

| Trabajo | Dónde quedó | Por qué no se cuenta como entrega |
|---|---|---|
| API Go (auth JWT/JWKS, dominio, store, tests) | PR #28 y ramas `feat/*` | Reemplazada por Express el 28-oct |
| Planner, Triaje, Bandeja, Archivos, Métricas y Admin del prototipo | Commits 2026-10-19/23 | Reemplazados por la app actual, que no tiene esas rutas |
| Carpeta automática en Supabase Storage | `fc248a1` | El árbol actual no tiene carga de archivos ni bucket |
| `database/schema.sql` de Jeremy | `a66fcc2` | Reemplazado por `supabase/migrations/*` |
| Render/Vercel | `c4eec74` | Reemplazado por k3s + GHCR + Cloudflare |
| Documentos M365 | `docs/producto-m365/*` | Diseño de Vía 2, fuera del MVP |

---

## 7. Cómo se calculó

```bash
# Identidades normalizadas
git shortlog -sne --all --no-merges

# Commits de la entrega actual (desde el 28-oct)
git log --all --no-merges --since=2026-10-28 \
  --pretty=format:'%h|%ad|%an|%s' --date=short

# Detalle por persona
git log --all --no-merges --author='jereib' --name-only
git log --all --no-merges --author='Nicolas' --name-only
git log --all --no-merges --author='cafesincuchara' --name-only
```

**Advertencia:** el conteo de líneas no es una medida de aporte. El commit `9240ab1` de Nicolás mueve miles de líneas por la reorganización del monorepo y la incorporación de skills; eso no significa que su aporte funcional sea mayor que el de Jeremy. Por eso el registro prioriza funcionalidad, archivos y evidencia.

---

## 8. Enlaces

- [CHANGELOG.md](../../CHANGELOG.md)
- [SPRINTS.md](SPRINTS.md)
- Project #4: https://github.com/users/bulletformyvalentinefan/projects/4
- Registros de sprint: [#49](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/49), [#50](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/50), [#51](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/51), [#52](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/52)
