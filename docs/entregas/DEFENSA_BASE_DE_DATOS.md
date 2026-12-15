# Defensa de base de datos (EFT BDY1103)

Guion de 10 minutos: cada acción de la app se muestra junto al objeto de base de datos que ejecuta.

| # | Acción en la app | Objeto | Dónde está el código |
|---|------------------|--------|----------------------|
| 1 | Login con clave incorrecta | Función `pkg_reclutamiento.iniciar_sesion` (`%ROWTYPE`, `NO_DATA_FOUND`) | `supabase/migrations/20261215120000_objetos_plpgsql.sql` |
| 2 | Tercer intento fallido | Trigger `usuarios_bloqueo_intentos` → `bloquear_cuenta_por_intentos` | mismo archivo |
| 3 | Admin desbloquea (`POST /api/usuarios/:id/desbloquear`) | Procedimiento `desbloquear_usuario` (excepción propia `AQ004`) | mismo archivo |
| 4 | Postulaciones → «Aceptar todas (lote)» | Procedimiento `aceptar_postulaciones_pendientes`: cursor sin parámetros + cursor con parámetro anidado, `unique_violation` | mismo archivo |
| 5 | Inicio → Reporte por familia | Función `reporte_por_familia`: cursores anidados, arreglos (`uuid[]`, `text[]`) y `puntaje_candidato` (excepción propia `AQ002`) | mismo archivo |
| 6 | Completar una evaluación | Trigger `evaluaciones_finalizan_solicitud` | `20261031150517_esquema_inicial.sql` |
| 6b | Postulaciones → «Aceptar todas (lote)» (auditoría) | Trigger de **sentencia** `postulaciones_auditoria_sentencia` (tabla de transición, una vez por `UPDATE`) | `20261215130000_trigger_sentencia_auditoria.sql` |
| 7 | Solicitud → Notas de seguimiento | MongoDB: crear, leer, editar y eliminar | `backend/src/modules/notas/` |

## Equivalencias con Oracle PL/SQL

- `RECORD`: variables `record` y `tabla%rowtype`.
- `VARRAY`: arreglos nativos recorridos con `FOREACH`.
- `PACKAGE`: esquema `pkg_reclutamiento`.
- Excepciones predefinidas: `no_data_found`, `unique_violation`. Definidas por el usuario: `AQ001`–`AQ004` mediante `RAISE EXCEPTION ... USING ERRCODE`.

## Relacional frente a NoSQL

Las notas son texto libre con etiquetas variables, se anexan por solicitud y no necesitan joins ni transacciones con otras tablas. Un documento por nota encaja mejor que una tabla. Los datos con integridad referencial (candidatos, solicitudes, evaluaciones) siguen en PostgreSQL. Un índice `{solicitudId, creadoEn}` acelera la lectura.

## Puesta en marcha

1. Aplicar la migración `20261215120000_objetos_plpgsql.sql` en Supabase (`supabase db push`). Las cuentas existentes quedan con la clave de demostración `demo1234`.
2. Definir `MONGODB_URI` (y opcionalmente `MONGODB_DB`) en el backend. Sin esa variable las rutas `/api/notas` responden 503 y el resto de la app funciona.
3. Para repetir la demo del bloqueo: `call pkg_reclutamiento.desbloquear_usuario('<id>')`.
