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

## 2. Aplicar esquema y seed

**Fuente de verdad: `supabase/migrations/`** (ver su `README.md`). Aplicar en orden
numérico sobre un proyecto de pruebas limpio:

```bash
export PGPASSWORD='<password>'
for f in supabase/migrations/*.sql; do
  psql "host=aws-0-sa-east-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.wuozsunuzfrgbzakuqbv sslmode=require" \
    -v ON_ERROR_STOP=1 -f "$f"
done
```

Los archivos `schema.sql`, `seed.sql` y `policies_demo.sql` quedan como referencia
histórica del MVP inicial: **no reaplicarlos** sobre la base conectada (REQ-DB-11).

## 3. Frontend

En `frontend/.env.local` (gitignored, ver `.env.example`):

```
VITE_SUPABASE_URL=https://wuozsunuzfrgbzakuqbv.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-publishable-key del dashboard>
VITE_DATA_MODE=supabase
```

Sin `VITE_DATA_MODE=supabase` (o sin key), el frontend usa fixtures y no toca la BD.

## 4. RLS

`migrations/0005_rls.sql` habilita RLS por rol y pertenencia: `anon` no accede a
tablas de negocio, `authenticated` opera bajo políticas (analista → lo propio,
evaluador → lo asignado, jefatura → lectura, admin → todo). La API Go entra con
`service_role` y además valida rol. `policies_demo.sql` es **histórico** (MVP sin auth).

## 5. Tablas legacy

La Parcial 1 dejó tablas capitalizadas vacías (`Candidatos`, `Solicitudes_evaluacion`, …).
El esquema canónico usa minúsculas (ERS §6); ambas conviven sin conflicto.
Pendiente decidir si se eliminan las legacy.
