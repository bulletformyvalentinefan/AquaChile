<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Base de datos · AquaChile</h1>

<p align="center">
  Esquema, migraciones y datos sintéticos de PostgreSQL en Supabase.
</p>

---

## 1. Responsabilidad

El backend usa Supabase como base PostgreSQL remota. La carpeta `supabase/` es la fuente de verdad del esquema y de los datos sintéticos del entorno de validación.

- `migrations/`: cambios versionados del esquema.
- `seed.sql`: datos sintéticos de alta fidelidad.
- `config.toml`: configuración del CLI.

## 2. Tablas principales

| Grupo | Tablas |
|---|---|
| Personas y proceso | `usuarios`, `candidatos`, `solicitudes`, `evaluaciones`, `postulaciones` |
| Documentos | `documentos` |
| Reclutamiento | `plantas`, `familias_cargo`, `cargos`, `perfiles_cargo`, `requisiciones`, `requisicion_aprobaciones` |
| Microsoft 365 | `workspace_m365`, `sync_outbox`, `familias_cargo_plantillas`, `graph_eventos`, `graph_subscriptions` |
| Comunicaciones | `mensajes`, `plantillas_mensaje`, `correos_bloqueados`, `avisos`, `preferencias_aviso` |
| Asistente | `conversaciones`, `conversacion_mensajes`, `asistente_acciones` |
| Expediente y portal | `eventos_auditoria`, `acceso_candidato`, `solicitudes_derecho` |

Los IDs son UUID de punta a punta. Los tags de candidatos se retiraron con `20261127210000_quitar_tags_candidatos.sql`.

## 3. RLS

Todas las tablas tienen RLS habilitado y sin políticas: la Data API de Supabase queda denegada por defecto y solo accede el backend con su conexión Postgres.

La migración `20261123200000_endurecer_rls_e_indices.sql` completa las tablas de S1 y agrega índices para duplicados de postulación, requisiciones propias, cuota de correo y recordatorios.

## 4. Comandos

La contraseña se toma de `backend/.env`; no se escribe en el repositorio.

```bash
set -a
source backend/.env
set +a

export SUPABASE_DB_PASSWORD="$DATABASE_PASSWORD"
```

| Comando | Uso |
|---|---|
| `bun run db:link` | Vincula el proyecto de Supabase. |
| `bun run db:list` | Lista migraciones aplicadas. |
| `bun run db:push:dry` | Revisa los cambios pendientes sin aplicarlos. |
| `bun run db:push` | Aplica las migraciones. |
| `bun run db:seed` | Carga los datos sintéticos. |
| `bun run db:advisors` | Consulta recomendaciones de Supabase. |

Los scripts usan `bunx supabase@2.122.0` y están definidos en el `package.json` raíz.

## 5. Reglas

- No ejecutes `supabase db reset` esperando afectar la base remota.
- Toda migración nueva debe probarse con `db:push:dry` antes de aplicarla.
- No subas contraseñas, cadenas de conexión ni datos personales reales.
- El esquema y los seeds son sintéticos; no usar esta base para producción con PII real.
- Si cambias el esquema, actualiza también el documento del área afectada.

## Documentación relacionada

- [Operación y despliegue](../docs/OPERACION.md)
- [Backend](../backend/README.md)
- [README principal](../README.md)
