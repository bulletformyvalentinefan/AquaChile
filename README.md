# AquaChile — Reclutamiento y Selección 

Proyecto VcM Duoc UC. Centraliza la etapa psicolaboral: postulación pública con protección y TTL, triaje del Analista, solicitud de 12 campos, Planner de 4 estados, archivos, informe de selección y métricas réplica PowerBI. Datos 100% simulados en esta etapa.

## 1. Tecnologías y cómo se usan
| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS + React Router (pnpm) | Componentes con props/estados, diseño responsivo 360px/1440px |
| Pruebas | Karma 6 + Jasmine 5 + webpack/babel + coverage-istanbul | 10/10 specs, mocks de api/reloj/fetch, cobertura mayor a 80% |
| Datos | Supabase Postgres 15 (solo metadata) + fixtures locales | Tablas postulaciones, candidatos, solicitudes, plantillas, estados, eventos |
| Backend | Go (stub) | `POST /postulaciones` con rate-limit en memoria + `GET /health` |
| Público | `/postular` sin auth | 5 envíos/hora por IP, honeypot, CV max 5MB, TTL 15 días con anonimización |

## 2. Cómo correr (taller de alto cómputo)
```
cd frontend
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # Karma ChromeHeadless, 10/10
pnpm test:coverage  # genera frontend/coverage/
```

## 3. Quién hace qué
- **Vicente Herrera — Líder Técnico de Proyecto.** Diseño de la solución, arquitectura frontend escalable, sistema responsivo, ERS y trazabilidad rúbrica. Defiende IE2.1.3.
- **Nicolás — Analista Programador.** Implementa componentes bajo reglas IA, configura Karma/Jasmine, 10 pruebas, mocks y cobertura. Defiende IE2.1.4 parcial, IE2.2.2, IE2.3.2.
- **Jeremy — Administrador de Base de Datos.** Modelo, `schema.sql`, `seed.sql` ficticio, `expires_at` y purga TTL, métricas 755. Defiende datos y métricas.
