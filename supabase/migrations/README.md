# Migraciones — AquaChile

Las migraciones son la **fuente de verdad** del esquema (REQ-DB-11). No reaplicar
`supabase/schema.sql`, `supabase/seed.sql` ni `supabase/policies_demo.sql` sobre la
base conectada: quedan como referencia histórica del MVP inicial.

## Orden de aplicación

Aplicar en un proyecto de **pruebas** limpio, en orden numérico:

| Archivo | Contenido |
| --- | --- |
| `0001_extensiones_y_tipos.sql` | `pgcrypto`, enums de dominio y `set_updated_at` |
| `0002_usuarios.sql` | tabla `usuarios`, helpers de rol y `provisionar_usuario` |
| `0003_negocio.sql` | catálogos, talent pool, postulaciones, solicitudes, asignaciones, evaluaciones, documentos, eventos y notificaciones |
| `0004_indices_triggers.sql` | índices por consulta y triggers `updated_at` |
| `0005_rls.sql` | RLS por rol y pertenencia |
| `0006_funciones.sql` | RPC transaccionales y máquina de estados |
| `0007_seed_catalogos.sql` | 14 familias de cargo y 4 estados del Planner |
| `0008_permisos.sql` | `GRANT`/`REVOKE` (anon sin acceso; authenticated bajo RLS) |

## Aplicar con `psql`

```bash
export PGPASSWORD='<password>'
for f in supabase/migrations/*.sql; do
  echo "== $f"
  psql "host=aws-0-sa-east-1.pooler.supabase.com port=5432 dbname=postgres \
        user=postgres.wuozsunuzfrgbzakuqbv sslmode=require" -v ON_ERROR_STOP=1 -f "$f"
done
```

## Funciones (RPC)

Todas exigen actor y validan rol cuando la llamada viene de una sesión
`authenticated`. La API Go las invoca con `service_role` pasando `p_actor`.

| Función | Uso |
| --- | --- |
| `provisionar_usuario(email, nombre, rol)` | crea el perfil interno tras el alta en Auth |
| `aceptar_postulacion(postulacion_id, actor)` | crea solicitud + candidato; idempotente por `postulacion_id` |
| `rechazar_postulacion(postulacion_id, motivo, actor)` | cierra con motivo |
| `transicionar_solicitud(solicitud_id, destino, motivo, actor)` | máquina de estados del Planner |
| `guardar_evaluacion(...)` | borrador de evaluación (upsert) |
| `aprobar_evaluacion(solicitud_id, categoria, ajuste, actor)` | aprueba y marca `Informe_Enviado` |
| `purgar_postulaciones(ahora)` | expira por TTL y anonimiza rechazadas |
| `puede_ver_solicitud(id)` / `puede_editar_solicitud(id)` | helpers RLS (no invocar desde la app) |

## Pruebas de RLS

`supabase/tests/rls_negativas.sql` contiene aserciones negativas para ejecutar
contra el proyecto de pruebas (requiere usuarios demo provisionados). Ver el
encabezado del archivo.
