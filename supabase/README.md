<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Supabase · AquaChile</h1>

<p align="center">
  Esquema, migraciones y datos sintéticos de PostgreSQL.
</p>

---

El backend usa Supabase como base PostgreSQL remota. La carpeta `supabase/` es la fuente de verdad del esquema y de los datos sintéticos del entorno de validación.

## Tablas principales

| Tabla | Contenido |
|---|---|
| `usuarios` | Cuentas ficticias y rol. |
| `candidatos` | Personas registradas por el equipo interno. Los tags se retiraron con `20261127210000_quitar_tags_candidatos.sql`. |
| `solicitudes` | Evaluaciones solicitadas, estado, etapa, agenda y evento de Google del organizador. |
| `evaluaciones` | Resultado, observaciones y estado de la evaluación. |
| `postulaciones` | Envíos del portal público y su triaje. |
| `documentos` | Metadatos de CV, entrevista e informe; el archivo vive en SharePoint. |
| `conversaciones` y `conversacion_mensajes` | Historial del asistente interno. |
| `asistente_acciones` | Propuestas de escritura del agente con expiración e idempotencia. |
| `workspace_m365` | IDs de SharePoint, Planner y Teams, remitente y cursor delta. |
| `sync_outbox` | Cola de sincronización M365 con estado, intentos y backoff. |
| `familias_cargo_plantillas` | Plantillas y `cell_mapping` por familia; aún no se usa en el flujo actual. |
| `mensajes` | Cola e historial de correos transaccionales. |
| `plantillas_mensaje` | Overrides de asunto y cuerpo de los correos. |
| `correos_bloqueados` | Rebotes duros y quejas que no vuelven a recibir correo. |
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
  seed.sql      Datos sintéticos del entorno de validación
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

## Cargar datos sintéticos

El seed **reinicia la base del entorno desde cero**: vacía las tablas de la aplicación y carga datos nuevos. No lo ejecutes sobre información que quieras conservar.

Carga 8 usuarios (admin, analista, jefatura y 5 evaluadores), 27 cargos con perfil aprobado en las 14 familias, 9 requisiciones con preguntas de filtro, 60 procesos (20 por cada estado) con cierre y resultado en los finalizados, 40 evaluaciones con scorecard de competencias (20 borradores y 20 completadas), 100 postulaciones (60 aceptadas, 20 pendientes y 20 rechazadas) con origen/campaña y filtro, y 20 conversaciones del asistente. El seed **no crea documentos falsos**: los archivos se generan y suben después. Los candidatos ya no tienen tags.

```bash
npx supabase db query --linked --file supabase/seed.sql
cd backend
node scripts/cvs-demo.mjs
```

`cvs-demo.mjs` genera los CV PDF, los sube a la carpeta de cada proceso y a `Postulaciones pendientes`, guarda `cv_texto` y crea los informes Excel de los procesos finalizados. Requiere el backend en `API_URL` y el workspace M365 configurado en `/m365`.

Si hay CV antiguos con enlace pero sin texto extraído, rellénalos sin volver a subir archivos:

```bash
pnpm --filter backend backfill:texto -- --dry-run
pnpm --filter backend backfill:texto
```

Para comprobar el resultado:

```bash
node scripts/verificar-demo.mjs
node scripts/simular-informe.mjs
```

- `verificar-demo.mjs` revisa conteos, CV/informes en SharePoint, preguntas por familia y ausencia de enlaces falsos.
- `simular-informe.mjs` carga una entrevista VTT de Coordinador de Operaciones, ejecuta el informe IA real y muestra el orden del Excel.

### Limpiar SharePoint

```bash
node scripts/limpiar-sharepoint.mjs            # dry-run + manifiesto
node scripts/limpiar-sharepoint.mjs --aplicar  # mueve todo a la papelera
```

Conserva la configuración de `workspace_m365`; solo borra el contenido del drive.

## Migraciones recientes

- `20261127210000_quitar_tags_candidatos.sql`: eliminó `tags` de candidatos. Ya está aplicada en producción.
- `20261128120000_postulacion_solicitud_backfill.sql`: completó `solicitud_id` en las postulaciones aceptadas antiguas. Ya está aplicada.
- `20261128121000_organizador_google_event.sql`: agregó `organizador_google_event_url` y `organizador_google_event_id`, y limpió enlaces de Teams que habían quedado en el campo de calendario. Ya está aplicada.

El seed actual también guarda `solicitud_id` en las postulaciones aceptadas, así que una base nueva queda consistente sin backfill manual.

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
