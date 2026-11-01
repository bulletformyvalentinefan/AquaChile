# Avance de los issues de Nicolas

> **Documento histórico (2026-10-20).** Describe el avance sobre la **API Go** y el prototipo, reemplazados por Express el 2026-10-28. No refleja el estado actual. Para el registro vigente ver [`REGISTRO_APORTES.md`](../entregas/REGISTRO_APORTES.md) y [`SPRINTS.md`](../entregas/SPRINTS.md).

Base: `feat/mvp-funcional`, commit `0066c30`. Rama de entrega:
`feat/nicolas-issues-mvp`. Solo se incluyen avances relacionados con los issues
#15 a #22. Esta entrega no los marca como terminados.

## Que cambia

| Issue | Avance | Falta para cerrar |
| --- | --- | --- |
| #15 | Login/logout, perfil de `/api/me`, guardas y permisos; pruebas de navegador de recarga/logout y rechazo HTTP de usuarios sin autorización. JWT ES256 exige expiración. | Validar integración con un proveedor de identidad desplegado y la matriz con arquitectura/datos. |
| #16 | Sin fallback a demo; paginación completa, UUID y estados validados, errores/reintento y descarte de respuestas antiguas. | Validación completa de campos y contratos de mutación. |
| #17 | Sin recepción ficticia en UI real. Adaptador multipart con CV y clave idempotente; aceptación HTTP local de envío ficticio, archivo inválido y doble envío. | Almacenamiento privado aprobado, habilitación del formulario real, compensación ante fallos y recuperación autorizada. |
| #18 | Bandeja real de solo lectura, carga de todas las páginas y CSV con escape y neutralización de fórmulas. Orden del servidor con desempate por UUID. | Creación, edición, papelera persistentes y conflictos de escritura. |
| #19 | Triaje y movimientos locales bloqueados en modo real. Jefatura no arrastra tarjetas. | Contrato transaccional autorizado y prueba de aceptación concurrente sin duplicados. |
| #20 | Sin guardado, aprobación o correo ficticios en modo real. Jefatura no guarda borradores; Archivos selecciona por UUID. | Detalle persistido, validaciones de aprobación y documentos privados. |
| #21 | Métricas del analista filtradas por identidad en las seis consultas del servidor; admin/jefatura conservan alcance global. Estados de carga/error/vacío y timing nulo. | Comprobar consultas en BD de pruebas, auditoría y notificaciones persistentes. |
| #22 | Regresiones UI, aceptación HTTP Go local y Playwright en escritorio/móvil con API/Auth sintéticos. CI incorpora backend y navegador sin secretos. | Flujo completo persistido en entorno separado, revisión humana y comprobación posterior al merge. |

Las operaciones demo cambian memoria; no son evidencia de persistencia. Las
notificaciones reales indican integración pendiente, no una bandeja sincronizada.
El listado carga todas las páginas permitidas por el servidor. Si los metadatos
cambian durante la carga, se muestra error y se puede reintentar, sin devolver
resultados parciales. Los conteos visibles siguen sujetos a permisos y filtros.

## Seguridad

Se eliminó la contraseña predeterminada del aprovisionador. Ahora exige
`DEMO_PASSWORD` y no imprime cuentas ni identificadores en su resumen. No se
ejecutó contra Supabase. Si antes se usó la contraseña predeterminada, el
responsable debe restablecer esas cuentas y revocar sus sesiones.

La revisión estática encontró estos bloqueos en las migraciones. No se comprobó
su despliegue ni se modificó SQL; requieren revisión con Jeremy y arquitectura:

- `20261019134645_usuarios.sql` y `20261019134651_permisos.sql`: revisar la ejecución de `provisionar_usuario` por usuarios autenticados y la concesión global de funciones.
- `20261019134649_funciones.sql`: denegar perfiles ausentes/inactivos, comprobar pertenencia y obtener el actor de la sesión; restringir la purga al mantenimiento autorizado.
- `20261019134648_rls.sql`: revisar escrituras directas que pueden evitar las transiciones de negocio.

El alcance de métricas ya se corrige en las consultas de la API Go. Se comprueban
el usuario recibido por el repositorio y SQL/argumentos de las seis consultas sin
ejecutar una BD. Esto no certifica políticas RLS ni acceso directo a Supabase.

No se abrió ningún `.env` real, se publicaron secretos ni se auditó el historial.
Las claves públicas Supabase no se trataron como credenciales privilegiadas. La
ausencia de otros hallazgos en esta revisión no certifica ausencia de secretos.

## Verificacion

Desde la raíz, con Node compatible y pnpm 10:

```powershell
pnpm -r test
pnpm -r build
```

No ejecutar aprovisionamiento, migraciones, seeds ni smoke remoto como parte de
estas comprobaciones. No hay evidencia de despliegue o persistencia E2E en esta
entrega. La descarga CSV se prueba en Chrome con DOM y temporizadores; queda
pendiente comprobar un archivo descargado realmente en Firefox.

### Resultados locales del 19-10-2026

- `pnpm -r test`: suite de frontend y backend en verde; build TypeScript/Vite correcto.
- Cobertura del alcance configurado: 100% líneas, sentencias y funciones; 96,11% ramas. No es cobertura global.
- Lint: sin errores; cuatro advertencias sobre Fast Refresh y actualizaciones de estado en efectos de sesión/store.
- `go test ./... -skip '^TestIntegracion' -count=1`: correcto; no se ejecutaron integraciones Postgres.
- `go vet ./...`: correcto.
- `go test ./internal/auth -run '^TestVerificadorJWKSCacheExpira$' -count=50`: correcto. Se hizo determinista el test de expiración, que falló inicialmente por depender de un TTL de un nanosegundo en Windows. No se cambió el verificador.

Se usó Node 24.20.0 y Corepack con pnpm 10.20.0 para iniciar las verificaciones; se añadió
el directorio temporal de shims de Corepack al PATH de esa terminal para resolver
los scripts internos. No se cambió la configuración global ni la del repositorio.

### Segunda entrega local

- `pnpm -r test`: suite de frontend y backend en verde, build correcto. Permanecen las cuatro advertencias de lint ya descritas.
- Pruebas de navegador: 16/16 con Chrome instalado, ocho escenarios en escritorio y móvil. Se comprueban login, permisos, recarga, logout, doble submit, errores/reintento, métricas y formulario público sin falso éxito.
- El navegador usa la aplicación real en modo API con un servidor HTTP sintético local, no Supabase ni el backend. La sesión restaurada prueba el cliente Auth; no demuestra persistencia de negocio.
- `TestAceptacionHTTP*` usa el router Go real, identidad sintética y repositorios en memoria. Prueba rechazo de acceso, envío con CV ficticio, idempotencia y listado autorizado sin correo/IP/hashes. No conserva el archivo en Storage.
- Pruebas Go sin integración y `go vet ./...`: correctos. El harness solo acepta `TEST_DATABASE_URL`; ya no consulta `DATABASE_URL` como fallback.
- Lockfile validado con `pnpm install --frozen-lockfile --lockfile-only --ignore-scripts` usando pnpm 10.20.0.
- CI ejecuta `Test Frontend` y `Test Backend`, cada uno con pruebas Vitest y build; los resultados locales no sustituyen la ejecución de GitHub.

La segunda entrega no añade endpoints inventados ni modifica migraciones. El
flujo postular -> triar -> evaluar -> aprobar sigue pendiente de operaciones de
negocio y almacenamiento; no se presenta esta suite como prueba de ese flujo.
