# AquaChile — Reclutamiento y Selección (MVP frontend Parcial 2 DSY1104)

> **Alcance funcional vigente:** ver [matriz de alcance ARQ-01](docs/ALCANCE_MVP.md). Desde `frontend/`, ejecutar `pnpm install --frozen-lockfile` y `pnpm check` (Node 22.18+, pnpm 10 y Chrome). CI valida lint, tests, cobertura y build en PR y tras el merge, sin Docker ni credenciales de producción. Las secciones de entrega siguientes conservan el contexto original del MVP.

Proyecto VcM Duoc UC para centralizar la etapa psicolaboral. La base actual incluye
frontend React, API Go y migraciones Supabase. No todo el flujo está conectado:
las lecturas reales requieren sesión y las escrituras sin contrato están
bloqueadas. La demo offline se activa solo con `VITE_DATA_MODE=fixtures`.

Estado de esta rama y bloqueos: [avance de Nicolás](docs/DEV_NICOLAS.md).
Configuración actual: [frontend](frontend/README.md) y [backend](backend/README.md).

## 1. Estructura actual
- `frontend/` — Vite + React + TypeScript + Tailwind CSS (pnpm). Rutas: `/postular`, `/`, `/solicitud/nueva`, `/bandeja`, `/triaje`, `/planner`, `/archivos`, `/metricas`, `/admin`.
- `docs/ERS.md` v2.0 — última versión (entregable obligatorio).
- `docs/COBERTURA_TESTING.md` — comandos, alcance real de pruebas, mocks y límites.
- `docs/REGLAS_DESARROLLO_ASISTIDO_IA.md` — gobernanza de código con IA.
- `docs/MANUAL_PRESENTACION.md` — guion individual 60%.
- `supabase/` — migraciones, políticas y datos ficticios; no aplicarlos a una base conectada sin revisión.
- `backend/` — API Go: salud, sesión, catálogos, listados, métricas y recepción pública parcial. Storage y mutaciones internas siguen pendientes.

## 2. Tecnologías y cómo se usan
| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS + React Router (pnpm) | Componentes, sesión y rutas internas protegidas |
| Pruebas | Karma + Jasmine + webpack/Babel + coverage-istanbul; Go testing | Contratos simulados, UI y backend; ver alcance y evidencia en docs |
| Datos | Supabase Postgres 15 (solo metadata) + fixtures locales | Tablas postulaciones, candidatos, solicitudes, plantillas, estados, eventos |
| Backend | Go | `/healthz`, `/readyz`, `/api/me`, listados, catálogos, métricas y endpoints públicos |
| Público | `/postular` sin auth | Demo con validación de CV; envío real bloqueado hasta completar almacenamiento privado |

## 3. Cómo correr (taller de alto cómputo)
```
cd frontend
pnpm install
VITE_DATA_MODE=fixtures pnpm dev  # Bash: demo offline explícita
pnpm dev        # http://localhost:5173
pnpm test       # Karma ChromeHeadless
pnpm test:coverage  # genera frontend/coverage/
```

En PowerShell, usar `$env:VITE_DATA_MODE = 'fixtures'` antes de `pnpm dev`
para la demo. Para API real, seguir `frontend/README.md`; no usar credenciales
privilegiadas en variables `VITE_*`.

## 4. Quién hace qué
- **Vicente Herrera — Líder Técnico de Proyecto.** Diseño de la solución, arquitectura frontend escalable, sistema responsivo, ERS y trazabilidad rúbrica. Defiende IE2.1.3.
- **Nicolás — Analista Programador.** Implementa componentes bajo reglas IA, configura Karma/Jasmine, 10 pruebas, mocks y cobertura. Defiende IE2.1.4 parcial, IE2.2.2, IE2.3.2.
- **Jeremy — Administrador de Base de Datos.** Modelo, `schema.sql`, `seed.sql` ficticio, `expires_at` y purga TTL, métricas 755. Defiende datos y métricas.

## 5. Trazabilidad a rúbrica
IE2.1.1 Estructura React sólida — `frontend/`, README sec. 2-3. IE2.1.2 Props/estados + Tailwind — ERS sec. 8, `features/`, `components/ui/`. IE2.2.1 10 pruebas — `docs/COBERTURA_TESTING.md` sec. 3. IE2.3.1 Proceso completo — mismo doc sec. 2, 4-6. Presentación — `docs/MANUAL_PRESENTACION.md`.

## 6. Entregables AVA
1. Enlace GitHub público de este repo. 2. ZIP del proyecto (`git archive` o carpeta comprimida). 3. `docs/ERS.md`. 4. `docs/COBERTURA_TESTING.md`.

## 7. Alcance final (1 mes, fuera de nota actual)
Graph/SharePoint/Planner reales, Turnstile, antivirus, RLS productiva, LLM de inyección. Bloqueantes en `CHECKLIST_ETAPA2.md`.
