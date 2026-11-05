<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Supabase · AquaChile</h1>

<p align="center">
  Esquema, migraciones y datos ficticios de PostgreSQL.
</p>

---

El backend usa Supabase como base PostgreSQL remota. La carpeta `supabase/` es la fuente de verdad del esquema y de los datos ficticios.

## Tablas principales

| Tabla | Contenido |
|---|---|
| `usuarios` | Cuentas ficticias y rol. |
| `candidatos` | Personas registradas por el equipo interno. |
| `solicitudes` | Evaluaciones solicitadas, estado y etapa del Planner. |
| `evaluaciones` | Resultado, observaciones y estado de la evaluación. |
| `postulaciones` | Envíos del portal público y su triaje. |
| `documentos` | CV, entrevista e informe en `bytea`. |
| `conversaciones` | Historial del asistente interno. |

Todas las tablas tienen RLS habilitado y sin políticas: la Data API de Supabase queda denegada por defecto y solo accede el backend con su conexión Postgres.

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

El seed es idempotente: funciona sobre una base vacía o poblada y no duplica filas, porque cada bloque usa correos propios y claves naturales. Aporta 30 solicitudes (10 por estado del proceso) con sus evaluaciones y tres documentos cada una, 30 postulaciones (10 por estado del triaje) y 10 conversaciones del asistente.

```bash
npx supabase db query --remote --yes --file supabase/seed.sql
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

---

Volver al [índice de documentación](../docs/README.md).
