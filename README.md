# AquaChile · Reclutamiento y Selección

Proyecto VcM Duoc UC (DSY1104). Es una aplicación web gratuita que centraliza la evaluación psicolaboral y reemplaza la operación dispersa en Forms, Excel, Planner y Power BI. No necesita licencias de Microsoft 365.

| Antes (M365) | Ahora |
|---|---|
| Microsoft Forms (12 campos) | `/solicitud/nueva`: formulario con validaciones |
| Excel de control | `/bandeja`: tabla con búsqueda y filtros (tabla `solicitudes` en Supabase) |
| Planner (4 etapas) | `/planner`: Kanban Recibida → Agendada → Realizada → Informe enviado |
| Power BI | `/metricas`: KPI y gráficos calculados en vivo |

## Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + React Router
- **Base de datos:** Supabase (Postgres, plan gratuito)
- **Tests:** Vitest + Testing Library (jsdom)
- **Gestor de paquetes:** pnpm

## Cómo correr
```bash
pnpm install
pnpm dev             # http://localhost:5173
pnpm test            # tests con Vitest
pnpm test:coverage   # tests + reporte de cobertura (coverage/)
pnpm build           # build de producción
```

Sin configurar nada, la app funciona con **datos locales de ejemplo** guardados en `localStorage`.

## Conectar Supabase
1. Crea un proyecto en [supabase.com](https://supabase.com) (plan gratis).
2. En **SQL Editor**, ejecuta `supabase/schema.sql` y después `supabase/seed.sql`.
3. Copia `.env.example` como `.env.local` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Project Settings → API).
4. Reinicia `pnpm dev`. El pie de página debe decir "Conectado a Supabase".

### Etapa 1: carpeta y documentos automáticos
Cuando se envía el formulario, el sistema crea la carpeta `reclutador/mes/candidato - cargo/` en Supabase Storage. Ahí sube el CV y el descriptor, y copia el informe Excel y la pauta Word que corresponden a la familia de cargo (`src/lib/plantillas.ts`).

1. En el **SQL Editor**, ejecuta `supabase/etapa1-documentos.sql`. Crea los buckets privados `documentos` y `plantillas` y la tabla `documentos`.
2. En **Storage → plantillas**, sube los 6 archivos de la carpeta `plantillas/` a la raíz del bucket, sin subcarpetas.
3. Para regenerar las plantillas de demo, ejecuta `pnpm plantillas`.

Si algún paso falla, la solicitud igual se guarda. En el detalle se ve qué falta y aparece el botón "Completar carpeta" para reintentar.

> Las políticas de `schema.sql` son **solo para la demo** con datos ficticios: permiten leer y escribir con la anon key. Antes de usar datos reales hay que agregar login (Supabase Auth) y restringir el acceso al equipo de Reclutamiento.

## Estructura
```
src/
  lib/
    constants.ts          catálogos del caso (reclutadores, familias, estados…)
    types.ts              tipos de dominio
    solicitudes.ts        reglas de negocio puras (validación, filtros, métricas)
    repositorio.ts        acceso a datos: Supabase o localStorage
    SolicitudesContext.tsx  estado global + acciones
  components/             UI reutilizable (ui.tsx, Layout, charts)
  pages/                  una página por ruta
  **/*.test.ts(x)         tests junto al código
supabase/                 schema.sql y seed.sql
docs/                     requerimientos y contexto del caso
```

Todos los datos son ficticios. No subir CV ni información personal real.
