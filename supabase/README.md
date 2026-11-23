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
| `documentos` | Metadatos de CV, entrevista e informe; el archivo vive en SharePoint. |
| `conversaciones` | Historial del asistente interno. |
| `workspace_m365` | IDs de SharePoint, Planner y Teams, remitente y cursor delta. |
| `sync_outbox` | Cola de sincronización M365 con estado, intentos y backoff. |
| `familias_cargo_plantillas` | Plantillas y `cell_mapping` por familia; aún no se usa en el flujo actual. |
| `mensajes` | Cola e historial de correos transaccionales. |
| `plantas`, `familias_cargo`, `cargos` | Catálogos de S1. |
| `perfiles_cargo` | Perfiles versionados por cargo. |
| `requisiciones`, `requisicion_aprobaciones` | Vacantes y su flujo de aprobación. |
| `eventos_auditoria` | Timeline y trazabilidad de acciones. |
| `acceso_candidato` | Tokens hasheados del portal del candidato. |
| `solicitudes_derecho` | Solicitudes de acceso, rectificación o supresión. |

Todas las tablas tienen RLS habilitado y sin políticas: la Data API de Supabase queda denegada por defecto y solo accede el backend con su conexión Postgres. La migración `20261123200000_endurecer_rls_e_indices.sql` completa las tablas de S1.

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

Carga 8 usuarios (admin, analista, jefatura y 5 evaluadores), 60 candidatos con 60 solicitudes (20 por cada estado del proceso), 40 evaluaciones (20 borradores y 20 completadas), 180 documentos (metadatos de CV, entrevista e informe), 60 postulaciones (20 por estado del triaje) y 20 conversaciones del asistente.

Los documentos del seed usan un enlace ficticio (`example.invalid`) porque el binario vive en SharePoint. Para probar la descarga hay que cargar archivos reales desde la app y configurar el workspace M365.

```bash
npx supabase db query --remote --yes --file supabase/seed.sql
```

### Documentos en SharePoint

Los archivos se suben a SharePoint desde la app; PostgreSQL conserva solo metadatos, enlace y texto extraído. Para la demo se necesita un workspace M365 configurado en `/m365`; sin él, la carga de documentos falla con un error claro.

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
