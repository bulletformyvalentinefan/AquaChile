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
- Un proyecto gratuito en [Supabase](https://supabase.com) (recomendado), o un PostgreSQL con TLS

## Puesta en marcha

```bash
pnpm install
```

1. Copia `backend/.env.example` a `backend/.env` y completa `DATABASE_URL`. En Supabase: **Connect → Session pooler → URI**, reemplazando la contraseña.
   ```env
   DATABASE_URL=postgresql://...
   PORT=3000
   CORS_ORIGIN=
   TRUST_PROXY=0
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

   En desarrollo, Vite redirige `/api` al backend, así que el frontend no necesita `localhost` hardcodeado.

El detalle de migraciones, seed y comandos de Supabase está en [`supabase/README.md`](supabase/README.md).

## Tests

```bash
pnpm -r test
# o por separado
pnpm --filter frontend test
pnpm --filter backend test
```

- **Backend:** Vitest + Supertest, con repositorios en memoria (no necesita base de datos).
- **Frontend:** Vitest + Testing Library, con la API simulada.

La guía para escribir las pruebas está en [`docs/frontend/COBERTURA_TESTING.md`](docs/frontend/COBERTURA_TESTING.md).

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Liveness de la API (pública) |
| GET | `/api/salud/ready` | Readiness: comprueba la base de datos (pública) |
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

Todas las rutas salvo `/api/salud`, `/api/salud/ready`, `/api/auth/login` y `/api/public/postulaciones` requieren el header `x-usuario-id` con el UUID de un usuario del seed. Los errores de validación responden `400 { error, campos: { campo: mensaje } }`.

## Despliegue

La aplicación se publica en **k3s** (Oracle Cloud, arm64) y se expone con
**Cloudflare Tunnel** en `https://aquachile.plop.blog`.

- Frontend y backend corren en el clúster.
- Las imágenes se construyen para `linux/arm64` y se publican en GHCR con
  GitHub Actions.
- La base de datos es el proyecto de Supabase; no hay Postgres dentro del
  clúster.
- El Ingress de Traefik enruta `/api` al backend y `/` al frontend. Cloudflare
  termina el TLS.

La guía completa, con creación de secretos, actualización de imágenes y
diagnóstico, está en [`docs/despliegue/K3S.md`](docs/despliegue/K3S.md).

Resumen:

```bash
# 1. Publicar imágenes: push a main/mvp-fullstack o ejecutar el workflow

# 2. Crear el namespace
sudo kubectl apply -f k8s/namespace.yaml

# 3. Crear el secreto de base de datos
sudo kubectl -n aquachile create secret generic aquachile-secrets \
  --from-literal=DATABASE_URL='postgresql://...'

# 4. Aplicar manifiestos
sudo kubectl apply -k k8s

# 5. Verificar
curl https://aquachile.plop.blog/api/salud
```

Antes del primer despliegue, aplica el esquema con `npx supabase db push --linked`.
No cargues `supabase/seed.sql` en producción.

## Equipo

| Integrante | Rol | Módulos |
|---|---|---|
| Nicolás Irarrázabal | Analista Programador | Base del proyecto, solicitudes |
| Vicente Herrera | Líder Técnico | Candidatos, ingreso y roles |
| Jeremy | Administrador de Base de Datos | Evaluaciones, dashboard, base de datos y despliegue |

## Fuera del alcance

Integraciones con Microsoft 365 (Forms, Power Automate, Planner, OneDrive/SharePoint), Copilot y generación de informes con IA. Quedan como evolución futura.
