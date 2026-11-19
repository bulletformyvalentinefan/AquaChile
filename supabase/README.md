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
| `workspace_m365` | IDs de SharePoint, Planner y Teams para la Fase 1 de M365. |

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

El seed **reinicia la base de demo desde cero**: vacía las tablas de la aplicación y carga datos nuevos. No lo ejecutes sobre información que quieras conservar.

Carga 8 usuarios (admin, analista, jefatura y 5 evaluadores), 60 candidatos con 60 solicitudes (20 por cada estado del proceso), 40 evaluaciones (20 borradores y 20 completadas), 180 documentos (CV, entrevista e informe por solicitud), 60 postulaciones (20 por estado del triaje) y 20 conversaciones del asistente.

```bash
npx supabase db query --remote --yes --file supabase/seed.sql
```

### Currículums en PDF

El seed deja los CV con un contenido de relleno. Para generar un PDF real por candidato (una página, ~3 KB, con nombre, cargo, experiencia y competencias):

```bash
pnpm --filter backend seed:cvs
```

El script lee `backend/.env`, actualiza solo los documentos de tipo `cv` y se puede volver a ejecutar sin duplicar nada. Las entrevistas y los informes de selección siguen siendo marcadores.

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
