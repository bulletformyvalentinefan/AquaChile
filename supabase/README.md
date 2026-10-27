# Supabase — conexión AquaChile

Proyecto: `wuozsunuzfrgbzakuqbv` · Región: **sa-east-1 (São Paulo, pooler IPv4)**.

## 1. Por qué pooler y no el host directo

`db.wuozsunuzfrgbzakuqbv.supabase.co` resuelve **solo a IPv6**; en entornos sin IPv6
da `Network is unreachable`. Se usa el pooler IPv4 de Supavisor:

```
host: aws-0-sa-east-1.pooler.supabase.com
port: 5432            # modo sesión (DDL/migraciones). 6543 = transacción
database: postgres
user: postgres.wuozsunuzfrgbzakuqbv
password: <SUPABASE_DB_PASSWORD>   # nunca en el repo
```

La contraseña y la URL de conexión viven en el `.env` de la raíz del repositorio.

## 2. Aplicar esquema y seed

**Fuente de verdad: `supabase/migrations/`** (ver su `README.md`). Aplicar en orden
numérico sobre un proyecto de pruebas limpio. Los archivos usan el formato
`<timestamp>_nombre.sql`, así que el CLI los aplica en orden y registra cada uno
en `supabase_migrations.schema_migrations`:

```bash
cd ..                       # raíz del repositorio
pnpm install
set -a; . ./.env; set +a    # DATABASE_URL apunta al pooler
pnpm db:push
```

Los archivos `schema.sql`, `seed.sql` y `policies_demo.sql` quedan como referencia
histórica del MVP inicial: **no reaplicarlos** sobre la base conectada (REQ-DB-11).

## 3. Cuentas de prueba

Las seis cuentas de prueba de `docs/backend/REQUERIMIENTOS_MVP.md` §4.2 se crean en
Supabase Auth y se provisionan en la tabla `usuarios`:

```bash
set -a; . ./.env; set +a
node frontend/scripts/provision-demo-users.mjs
```

El script requiere `DEMO_PASSWORD` explícita y solo imprime un resumen sin
identidades. Crea o localiza cuentas Auth; revisar aparte sus perfiles en
`public.usuarios` antes de probar RLS. No ejecutarlo como una comprobación local.

## 4. Frontend

El frontend **no** consulta Supabase: pide los datos a la API Go. Solo usa
Supabase Auth para la sesión. En `frontend/.env.local` (gitignored, ver
`frontend/.env.example`):

```
VITE_API_URL=http://localhost:8080
VITE_DATA_MODE=api
VITE_SUPABASE_URL=https://wuozsunuzfrgbzakuqbv.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-publishable-key del dashboard>
```

Solo `VITE_DATA_MODE=fixtures` activa datos demo. Sin modo explícito se intenta
usar API; una URL ausente o una configuración inválida muestran error, sin
fallback a fixtures.

## 5. RLS

`migrations/20261019134648_rls.sql` habilita RLS por rol y pertenencia: `anon` no
accede a tablas de negocio, `authenticated` opera bajo políticas (analista → lo
propio, evaluador → lo asignado, jefatura → lectura, admin → todo). La API Go entra
con el rol privilegiado de la base y además valida el rol en Go. `policies_demo.sql`
es **histórico** (MVP sin auth).

`frontend/scripts/supabase-smoke.mjs` verifica las dos cosas: que el esquema está
migrado y que `anon` sigue sin acceso a las tablas de negocio.

## 6. Tablas legacy

El esquema anterior (`supabase/schema.sql`) usaba nombres de columna distintos
(`analista_solicitante`, `eventos.actor`). Las migraciones son idempotentes, así
que aplicarlas sobre ese esquema deja esas tablas sin migrar: hay que partir de
un proyecto limpio o borrar antes el esquema anterior.
