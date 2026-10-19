# AquaChile — Reclutamiento y Selección (MVP funcional)

> **Alcance funcional vigente:** ver [matriz de alcance ARQ-01](docs/ALCANCE_MVP.md) y el contrato en [REQUERIMIENTOS_MVP](docs/REQUERIMIENTOS_MVP.md). Las secciones 4 a 7 conservan el contexto de la entrega del Parcial 2.

Proyecto VcM Duoc UC. Centraliza la etapa psicolaboral: postulación pública con protección y TTL, triaje del Analista, solicitud de 12 campos, Planner de 4 estados, documentos privados, informe de selección, auditoría, notificaciones y métricas. Todos los datos de prueba son ficticios.

## 1. Estructura

| Carpeta | Contenido | Documentación |
|---|---|---|
| `backend/` | API Go: autenticación con Supabase Auth (JWKS), autorización por rol, endpoints de negocio, Storage privado | [backend/README.md](backend/README.md) |
| `frontend/` | React + Vite + TypeScript: sesión, rutas protegidas y pantallas sobre la API Go; modo demo explícito | [frontend/README.md](frontend/README.md) |
| `supabase/` | Migraciones (fuente de verdad del esquema), RLS, funciones transaccionales, buckets privados | [supabase/README.md](supabase/README.md) |
| `docs/` | ERS, arquitectura, alcance, requerimientos, testing y evidencia de liberación | [docs/COBERTURA_TESTING.md](docs/COBERTURA_TESTING.md) |

## 2. Tecnologías y cómo se usan

| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS + React Router (pnpm) | Pantallas por rol; solo muestra éxito con confirmación del servidor |
| Backend | Go 1.25 (`net/http`, pgx) | Valida JWT, resuelve el rol en `public.usuarios`, aplica permisos y escribe con auditoría |
| Datos | Supabase Postgres + Storage privado | Migraciones, RLS, funciones transaccionales, buckets `cv`/`descriptores`/`informes` |
| Pruebas | Go `testing` · Karma + Jasmine + coverage-istanbul · `node:test` | Dominio, contrato HTTP, sesión, flujo completo y herramientas (ver `docs/COBERTURA_TESTING.md`) |
| Público | `/postular` sin auth | Rate limit por IP, honeypot, CV ≤ 5 MB guardado en bucket privado, TTL 15 días |

## 3. Cómo correr

```bash
# API (requiere .env en la raíz; sin DATABASE_URL usa repositorios en memoria)
cd backend && go run ./cmd/api

# Frontend (en otra terminal)
cd frontend && pnpm install && pnpm dev   # http://localhost:5173

# Verificaciones
cd backend && go test ./...
cd frontend && pnpm check
```

Sin backend, `VITE_DATA_MODE=fixtures` levanta el frontend en modo demo (rol ficticio, datos en memoria). Credenciales y claves solo en `.env` / `.env.local`, nunca en el repositorio.

## 4. Quién hace qué
- **Vicente Herrera — Líder Técnico de Proyecto.** Diseño de la solución, arquitectura frontend escalable, sistema responsivo, ERS y trazabilidad rúbrica. Defiende IE2.1.3.
- **Nicolás — Analista Programador.** Implementa componentes bajo reglas IA, configura Karma/Jasmine, 10 pruebas, mocks y cobertura. Defiende IE2.1.4 parcial, IE2.2.2, IE2.3.2.
- **Jeremy — Administrador de Base de Datos.** Modelo, `schema.sql`, `seed.sql` ficticio, `expires_at` y purga TTL, métricas 755. Defiende datos y métricas.

## 5. Trazabilidad a rúbrica
IE2.1.1 Estructura React sólida — `frontend/`, README sec. 2-3. IE2.1.2 Props/estados + Tailwind — ERS sec. 8, `frontend/src/components/ui.tsx`, `frontend/src/pages/`. IE2.2.1 Pruebas — `docs/COBERTURA_TESTING.md` sec. 1 y 3. IE2.3.1 Proceso completo — mismo doc sec. 2, 4-6. Presentación — `docs/MANUAL_PRESENTACION.md`.

## 6. Entregables AVA
1. Enlace GitHub público de este repo. 2. ZIP del proyecto (`git archive` o carpeta comprimida). 3. `docs/ERS.md`. 4. `docs/COBERTURA_TESTING.md`.

## 7. Pendiente (fuera del MVP actual)
Graph/SharePoint/Planner reales, envío de correos, Turnstile, antivirus de archivos y LLM de inyección. Bloqueantes en `docs/CHECKLIST_ETAPA2.md`.
