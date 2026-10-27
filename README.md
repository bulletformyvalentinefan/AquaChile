# AquaChile — Reclutamiento y Selección (MVP frontend Parcial 2 DSY1104)

> **Alcance funcional vigente:** ver [matriz de alcance ARQ-01](docs/ALCANCE_MVP.md). Desde `frontend/`, ejecutar `pnpm install --frozen-lockfile` y `pnpm check` (Node 22.18+, pnpm 10 y Chrome). CI valida lint, tests, cobertura y build en PR y tras el merge, sin Docker ni credenciales de producción. Las secciones de entrega siguientes conservan el contexto original del MVP.

Proyecto VcM Duoc UC. Centraliza la etapa psicolaboral: postulación pública con protección y TTL, triaje del Analista, solicitud de 12 campos, Planner de 4 estados, archivos, informe de selección y métricas réplica PowerBI.

## 1. Estructura actual
- `frontend/` — Vite + React + TypeScript + Tailwind CSS (pnpm). Rutas: `/postular`, `/`, `/solicitud/nueva`, `/bandeja`, `/triaje`, `/planner`, `/archivos`, `/metricas`, `/admin`.
- `backend/` — API Go: salud, sesión, catálogos, listados, métricas y recepción pública parcial. Storage y mutaciones internas siguen pendientes.
- `docs/ERS.md` v2.0 — última versión (entregable obligatorio).
- `docs/ARQUITECTURA.md` — capas, modelo, roles y separación MVP/M365.
- `docs/PRODUCTO_M365.md` — arquitectura de producto real: Postgres + Microsoft Graph + worker de sync, Teams, SharePoint, Planner, costos y fases.
- `docs/MOTOR_INFORME_IA.md` — pipeline de informe con IA: VTT de Teams → contexto/skill → JSON validado → Excel, modelos gratuitos (MiMo) y sandbox trial Microsoft 365.
- `docs/M365_REFERENCIA_TECNICA.md` — restricciones verificadas de Graph, Planner, SharePoint, Teams, Excel, Exchange y Supabase, con fuentes oficiales.
- `docs/ACCESO_M365_AQUACHILE.md` — dossier de acceso a Microsoft 365 para TI/Seguridad: permisos, recursos, piloto y responsabilidades.
- `docs/COBERTURA_TESTING.md` — alcance, 10 casos Jasmine+Karma, mocks, análisis (entregable obligatorio).
- `docs/REGLAS_DESARROLLO_ASISTIDO_IA.md` — gobernanza de código con IA.
- `docs/MANUAL_PRESENTACION.md` — guion individual 60%.
- `supabase/` — esquema y seed ficticios del MVP inicial. El modelo de datos del MVP funcional (migraciones, RLS y funciones) es alcance del Administrador de Base de Datos (issues DB-02, DB-03 y DB-07) y no forma parte de este repositorio todavía.
- `index.html` — prototipo visual v0, entrada viva de Vercel (`/`). No es el MVP React evaluable.
- `legacy/prototipo-v0-index.html` — copia de referencia congelada del mismo prototipo.

## 2. Tecnologías y cómo se usan
| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS + React Router (pnpm) | Componentes con props/estados, diseño responsivo 360px/1440px |
| Pruebas | Karma 6 + Jasmine 5 + webpack/babel + coverage-istanbul + Go testing | specs, mocks de api/reloj/fetch, cobertura mayor a 80%, pruebas unitarias del API |
| Datos | Supabase Postgres 15 (solo metadata) + fixtures locales | Tablas postulaciones, candidatos, solicitudes, plantillas, estados, eventos |
| Backend | Go 1.24 (`backend/`) | `/healthz`, `/readyz`, `/api/me`, listados, catálogos, métricas y endpoints públicos; el rol se resuelve en el servidor |
| Público | `/postular` sin auth | 5 envíos/hora por IP, honeypot, CV max 5MB, TTL 15 días con anonimización |

## 3. Cómo correr (taller de alto cómputo)
```
cd frontend
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # Karma ChromeHeadless, 10/10
pnpm test:coverage  # genera frontend/coverage/
```

El backend Go es opcional para la demo: sin `DATABASE_URL` arranca con los
repositorios en memoria y `USUARIOS_DEMO`. Con `DATABASE_URL` exige el esquema
versionado de datos (DB-02).

```
cd backend
go test ./... -skip '^TestIntegracion'
go run ./cmd/api
```

## 4. Quién hace qué
- **Vicente Herrera — Líder Técnico de Proyecto.** Diseño de la solución, arquitectura frontend escalable, sistema responsivo, ERS y trazabilidad rúbrica. Defiende IE2.1.3.
- **Nicolás — Analista Programador.** Implementa componentes bajo reglas IA, configura Karma/Jasmine, 10 pruebas, mocks y cobertura. Defiende IE2.1.4 parcial, IE2.2.2, IE2.3.2.
- **Jeremy — Administrador de Base de Datos.** Modelo, `schema.sql`, `seed.sql` ficticio, `expires_at` y purga TTL, métricas 755. Defiende datos y métricas.

## 5. Trazabilidad a rúbrica
IE2.1.1 Estructura React sólida — `frontend/`, README sec. 2-3. IE2.1.2 Props/estados + Tailwind — ERS sec. 8, `features/`, `components/ui/`. IE2.2.1 10 pruebas — `docs/COBERTURA_TESTING.md` sec. 3. IE2.3.1 Proceso completo — mismo doc sec. 2, 4-6. Presentación — `docs/MANUAL_PRESENTACION.md`.

## 6. Entregables AVA
1. Enlace GitHub público de este repo. 2. ZIP del proyecto (`git archive` o carpeta comprimida). 3. `docs/ERS.md`. 4. `docs/COBERTURA_TESTING.md`.

## 7. Producto real M365 (nueva etapa)
La arquitectura para la etapa de producto real está en [`docs/PRODUCTO_M365.md`](docs/PRODUCTO_M365.md): Postgres como fuente de verdad, Microsoft Graph como capa de integración y un worker de sincronización separado. La solicitud de acceso a TI/Seguridad, con permisos y plan de piloto, está en [`docs/ACCESO_M365_AQUACHILE.md`](docs/ACCESO_M365_AQUACHILE.md). Los bloqueantes históricos del MVP siguen en `docs/CHECKLIST_ETAPA2.md`.
