# Supabase

El backend usa Supabase como base PostgreSQL remota. La carpeta `supabase/` es la fuente de verdad del esquema y de los datos ficticios.

## Estructura

```text
supabase/
  migrations/   Cambios versionados del esquema
  seed.sql      Datos ficticios para demo
  config.toml   Configuración del CLI
```

## Linkear el proyecto

La contraseña se toma de `backend/.env`; no se escribe en el repositorio.

```bash
set -a
source backend/.env
set +a

export SUPABASE_DB_PASSWORD="$DATABASE_PASSWORD"
npx supabase link --project-ref wuozsunuzfrgbzakuqbv
```

## Aplicar migraciones

Revisar primero y luego aplicar:

```bash
npx supabase db push --linked --dry-run
npx supabase db push --linked
```

## Cargar datos ficticios

El seed solo funciona si las tablas de la aplicación están vacías. Si hay datos, aborta para no mezclar demo con datos reales.

```bash
npx supabase db query --linked --file supabase/seed.sql
```

Para vaciar solo una base de demo:

```sql
truncate table
  public.evaluaciones,
  public.solicitudes,
  public.postulaciones,
  public.candidatos,
  public.usuarios
restart identity cascade;
```

## Crear una migración nueva

```bash
npx supabase migration new nombre_del_cambio
```

Editar el archivo creado y aplicar con `db push`.

## Verificar

```bash
npx supabase migration list
npx supabase db advisors --linked
```

## Reglas

- No ejecutar `supabase db reset` esperando afectar Supabase remoto: resetea la base local.
- No ejecutar `db push --include-seed` sobre producción.
- No usar `supabase start` para este proyecto: el backend trabaja contra el proyecto remoto.
- Mantener `backend/.env` fuera de Git.
