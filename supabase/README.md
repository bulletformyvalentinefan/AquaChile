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

Orden: `schema.sql` → `seed.sql` → `policies_demo.sql`.

Con `psql`:

```bash
export PGPASSWORD='<password>'
psql "host=aws-0-sa-east-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.wuozsunuzfrgbzakuqbv sslmode=require" \
  -f supabase/schema.sql -f supabase/seed.sql -f supabase/policies_demo.sql
```

O pegar cada archivo en el **SQL Editor** del dashboard de Supabase.

## 3. Frontend

En `frontend/.env.local` (gitignored, ver `.env.example`):

```
VITE_SUPABASE_URL=https://wuozsunuzfrgbzakuqbv.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-publishable-key del dashboard>
VITE_DATA_MODE=supabase
```

Sin `VITE_DATA_MODE=supabase` (o sin key), el frontend usa fixtures y no toca la BD.

## 4. RLS

`policies_demo.sql` habilita lectura para `anon` y insert en `postulaciones_publicas`.
Es **TEMPORAL** para el MVP sin auth. La RLS productiva por analista/rol es fase final (ERS §1.3).

## 5. Tablas legacy

La Parcial 1 dejó tablas capitalizadas vacías (`Candidatos`, `Solicitudes_evaluacion`, …).
El esquema canónico usa minúsculas (ERS §6); ambas conviven sin conflicto.
Pendiente decidir si se eliminan las legacy.
