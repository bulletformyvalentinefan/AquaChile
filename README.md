# AquaChile · Reclutamiento y Evaluaciones

Aplicación de reclutamiento y evaluación psicolaboral para AquaChile. Integra un portal público de postulaciones, la revisión interna de antecedentes, la gestión de candidatos y el seguimiento de evaluaciones.

## Arquitectura

```
React + Tailwind CSS  →  Backend monolítico (Node.js + Express)  →  PostgreSQL (Supabase)
     frontend/                      backend/                            supabase/
```

- **frontend/**: React, TypeScript, Vite, Tailwind CSS y React Router. Habla con la API a través de `src/api/`.
- **backend/**: Express con TypeScript. Cada módulo separa modelo y validación, repositorio (SQL), servicio (reglas), controlador y rutas.
- **supabase/**: migraciones versionadas (`migrations/`) y datos ficticios (`seed.sql`) para la base PostgreSQL remota.

## Funcionalidades

| Código | Requisito | Módulo |
|---|---|---|
| RF-PUB | Landing pública y postulación en línea | portal público |
| RF01 | Ingreso interno con usuarios y roles | auth |
| RF02–RF03 | Registrar, editar y consultar candidatos | candidatos |
| RF04–RF05 | Crear solicitudes con cargo, familia, fecha y responsable | solicitudes |
| RF06–RF07 | Listado, detalle, búsqueda y filtros de solicitudes | solicitudes |
| RF08 | Estados Pendiente → En proceso → Finalizada | solicitudes |
| RF09 | Registrar fecha, resultado y observaciones de la evaluación | evaluaciones |
| RF10 | Dashboard con indicadores | dashboard |

## Portal público

- `/` es la landing de empleo: presenta la empresa, las áreas, las vacantes vigentes y el proceso de selección.
- `/postular` recibe postulaciones sin login, con consentimiento, honeypot y enlace opcional al CV.
- Las vacantes visibles se mantienen en `frontend/src/lib/vacantes.ts` a partir de las ofertas publicadas en `trabajos.aquachile.com`. El enlace “Ver todas las ofertas” siempre apunta al portal oficial.
- `/postulaciones` es la bandeja interna donde admin y analista aceptan o rechazan postulaciones.

## Ingreso y roles

El sitio público abre en `/`. El acceso interno está en `/login`; las cuentas de demostración se cargan con `supabase/seed.sql`:

| Correo | Rol | Puede |
|---|---|---|
| `admin@demo.cl` | admin | Todo, incluido crear y editar candidatos |
| `analista@demo.cl` | analista | Revisar postulaciones, crear y editar candidatos y solicitudes |
| `evaluador@demo.cl` | evaluador | Consultar y gestionar evaluaciones |
| `jefatura@demo.cl` | jefatura | Solo lectura |

El frontend guarda la sesión en `localStorage` y envía el header `x-usuario-id` en cada petición. El backend valida el header y responde `401` sin sesión o `403` si el rol no corresponde.

## Requisitos

- Node.js 22 o superior
- pnpm 10 (`corepack enable` lo activa)
- Un proyecto gratuito en [Supabase](https://supabase.com), o cualquier PostgreSQL

## Puesta en marcha

```bash
pnpm install
```

1. Crea `backend/.env` con `DATABASE_URL`, `PORT` y `CORS_ORIGIN`. En Supabase: **Connect → Session pooler → URI**, reemplazando la contraseña.
   ```env
   DATABASE_URL=postgresql://...
   PORT=3000
   CORS_ORIGIN=http://localhost:5173
   ```
2. Linkea el proyecto de Supabase y aplica las migraciones:
   ```bash
   set -a
   source backend/.env
   set +a

   export SUPABASE_DB_PASSWORD="$DATABASE_PASSWORD"
   npx supabase link --project-ref <project-ref>
   npx supabase db push --linked
   ```
3. Solo para una base de demo vacía, carga los datos ficticios:
   ```bash
   npx supabase db query --linked --file supabase/seed.sql
   ```
   El seed aborta si ya existen datos para no mezclar demo con datos reales.
4. Levanta frontend y backend:
   ```bash
   pnpm dev
   ```
   - Frontend: http://localhost:5173
   - API: http://localhost:3000/api/salud

El detalle de migraciones, seed y comandos de Supabase está en [`supabase/README.md`](supabase/README.md). Ya no existe `db:init`: el esquema se versiona en `supabase/migrations/`.

## Tests

```bash
pnpm -r test
```

- **Backend:** Vitest + Supertest, con repositorios en memoria (no necesita base de datos).
- **Frontend:** Vitest + Testing Library, con la API simulada.

La guía para escribir las pruebas está en [`docs/GUIA_TESTS.md`](docs/GUIA_TESTS.md).

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Estado de la API (pública) |
| POST | `/api/auth/login` | Ingreso con `{ correo }` (pública) |
| POST | `/api/public/postulaciones` | Postulación desde el portal público (pública) |
| GET | `/api/usuarios?rol=` | Usuarios, por ejemplo los evaluadores |
| GET | `/api/postulaciones?estado=` | Postulaciones para revisión (admin, analista) |
| PATCH | `/api/postulaciones/:id/aceptar` | Aceptar y crear candidato + solicitud (admin, analista) |
| PATCH | `/api/postulaciones/:id/rechazar` | Rechazar postulación (admin, analista) |
| GET | `/api/candidatos?q=` | Listado y búsqueda por nombre o correo |
| GET | `/api/candidatos/:id` | Detalle de un candidato |
| POST | `/api/candidatos` | Registrar candidato (admin, analista) |
| PUT | `/api/candidatos/:id` | Editar candidato (admin, analista) |
| GET | `/api/solicitudes?q=&estado=&familia=&responsableId=&desde=&hasta=` | Listado con filtros |
| GET | `/api/solicitudes/:id` | Detalle |
| POST | `/api/solicitudes` | Crear (nace en *Pendiente*) |
| PUT | `/api/solicitudes/:id` | Editar cargo, familia, responsable u observaciones |
| PATCH | `/api/solicitudes/:id/estado` | Cambiar estado |
| GET | `/api/evaluaciones?solicitudId=` | Evaluación registrada de una solicitud |
| GET | `/api/evaluaciones/:id` | Detalle de una evaluación |
| POST | `/api/evaluaciones` | Registrar evaluación (admin, evaluador) |
| PUT | `/api/evaluaciones/:id` | Actualizar evaluación (admin, evaluador) |
| GET | `/api/dashboard` | Indicadores del proceso (RF10) |

Todas las rutas salvo `/api/salud`, `/api/auth/login` y `/api/public/postulaciones` requieren el header `x-usuario-id` con el UUID de un usuario del seed. Los errores de validación responden `400 { error, campos: { campo: mensaje } }`.

## Despliegue

La aplicación se puede publicar gratis con el backend en [Render](https://render.com) y el frontend en [Vercel](https://vercel.com).

### Backend en Render

1. Crea un **Web Service** desde el repositorio y elige el plan **free**.
2. Build command: `pnpm install && pnpm --filter backend build`.
3. Start command: `pnpm --filter backend start`.
4. Configura las variables de entorno:
   - `DATABASE_URL`: cadena de Supabase (**Connect → Session pooler → URI**).
   - `CORS_ORIGIN`: URL pública del frontend en Vercel.
5. El archivo [`render.yaml`](render.yaml) deja la configuración lista para desplegar como Blueprint.

### Frontend en Vercel

1. Importa el repositorio y define `frontend` como **Root Directory**.
2. Framework preset: **Vite**. El [`frontend/vercel.json`](frontend/vercel.json) define la instalación desde la raíz del monorepo (`cd .. && pnpm install --frozen-lockfile`), el build con `cd .. && pnpm --filter frontend build` y la salida `dist`.
3. Variable `VITE_API_URL` con la URL pública del backend en Render.
4. El mismo archivo redirige las rutas de React Router a `index.html`.

Antes del primer despliegue, aplica el esquema con `npx supabase db push --linked`. No cargues `supabase/seed.sql` en producción.

## Equipo

| Integrante | Rol | Módulos |
|---|---|---|
| Nicolás Irarrázabal | Analista Programador | Base del proyecto, solicitudes |
| Vicente Herrera | Líder Técnico | Candidatos, ingreso y roles |
| Jeremy | Administrador de Base de Datos | Evaluaciones, dashboard, base de datos y despliegue |

## Fuera del alcance

Integraciones con Microsoft 365 (Forms, Power Automate, Planner, OneDrive/SharePoint), Copilot y generación de informes con IA. Quedan como evolución futura.
