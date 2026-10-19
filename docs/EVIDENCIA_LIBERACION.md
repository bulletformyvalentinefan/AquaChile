# Evidencia de liberación — rama `feat/dev-issues-nicolas`

Registro de verificación de los issues DEV-01 a DEV-08 (#15 a #22). Datos 100% ficticios; sin tokens, correos reales ni CV. Este documento informa lo que **se ejecutó** y lo que **falta ejecutar**: no reemplaza la revisión humana ni la verificación post-merge.

## 1. Entorno de la corrida

| Elemento | Valor |
|---|---|
| Fecha | 19-10-2026 |
| Sistema | Windows 11 (local) |
| Go | 1.27.0 (el módulo exige 1.25+) |
| Node / pnpm | 24.20.0 / 10.x |
| Navegador de Karma | Chrome Headless 155 |
| Base de datos | **No se usó.** No había un proyecto Supabase de pruebas disponible; no se escribió en el proyecto conectado. |

## 2. Comandos y resultados

| Comando | Resultado |
|---|---|
| `cd backend && go vet ./...` | Sin observaciones |
| `cd backend && go test ./...` | 198 pruebas OK · 5 omitidas (integración sin `TEST_DATABASE_URL`) · 0 fallos |
| `cd frontend && pnpm lint` | 0 errores · 0 advertencias |
| `cd frontend && pnpm test:tooling` | 34/34 OK |
| `cd frontend && pnpm test` | 154/154 specs Jasmine OK · cobertura 99,0% statements · 95,0% ramas · 98,8% funciones · 99,8% líneas (todos los archivos sobre el umbral) |
| `cd frontend && pnpm build` | TypeScript y build Vite OK |
| Recorrido manual en modo demo (`VITE_DATA_MODE=fixtures`) | Login demo → guarda de rutas → bandeja → métricas calculadas → Planner → detalle; sin errores de consola |

## 3. Qué detecta la suite (criterios de DEV-08)

- **Falsos éxitos:** la UI no muestra "Postulación recibida" si el servidor rechaza, si la respuesta no trae id, o sin CV; un fallo al triar deja la postulación pendiente; un fallo de persistencia no cambia el estado ni muestra éxito (`dev-08-aceptacion.spec.js`, `estado-acciones.spec.js`).
- **Cambios que solo viven en memoria:** el store arranca vacío y solo aplica la respuesta del servidor; en Go, un fallo de la base o del storage borra los archivos subidos y no confirma nada (`escritura_test.go`).
- **Dobles envíos:** doble clic en la postulación = un envío; doble aceptación = una solicitud; doble aprobación = rechazada (`api-demo.spec.js`, `escritura_test.go`, `flujo_integration_test.go`).
- **Usuarios sin autorización:** navegación directa sin sesión, permisos insuficientes, jefatura moviendo tarjetas, evaluador no asignado, analista ajeno descargando documentos, notificaciones de otro usuario (`seg-sesion.spec.js`, `escritura_test.go`).
- **Errores de red y conflictos:** red caída, JSON inválido, versión vieja (409) y borrador desactualizado.

## 4. Separación de niveles de prueba

| Nivel | Dónde | Toca base real |
|---|---|---|
| Unitarias y de contrato | `backend/internal/**/*_test.go` (excepto integración), `frontend/src/test/*.spec.js` | No |
| Integración | `backend/internal/store/postgres/*integration_test.go` | Sí, solo con `TEST_DATABASE_URL` de un proyecto de **pruebas** |
| E2E en navegador contra la API desplegada | Pendiente | — |

CI nunca recibe credenciales de base de datos: desde un PR no se escribe en ningún entorno.

## 5. Pendiente antes de marcar los issues como hechos

1. **Integración real:** aplicar las migraciones (incluida `20261019134652_storage_buckets.sql`, a revisar por datos/DB-05) en un proyecto Supabase de pruebas, provisionar las cuentas demo y ejecutar:
   ```bash
   cd backend
   TEST_DATABASE_URL='<dsn del proyecto de pruebas>' go test ./internal/store/postgres/... -v
   ```
2. **Smoke con la API levantada:** iniciar sesión con cada rol, postular con un CV ficticio, triar, crear una solicitud con CV y descriptor, agendar, evaluar, aprobar, recargar y confirmar que todo persiste; revisar `/readyz` (base y storage en `ok`).
3. **Revisión:** PR hacia `main` con los checks `Tests (Karma + Jasmine)` y `Build` en verde, más el nuevo `Backend (Go)`; aprobación del arquitecto y de datos (migración de buckets).
4. **Post-merge:** repetir el smoke del punto 2 sobre el despliegue y registrar aquí fecha, commit y resultado.
