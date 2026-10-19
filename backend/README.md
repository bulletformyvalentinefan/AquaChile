# Backend — AquaChile MVP funcional

API HTTP en Go para el MVP funcional de Reclutamiento y Selección.
Contrato y alcance en [`docs/REQUERIMIENTOS_MVP.md`](../docs/REQUERIMIENTOS_MVP.md).

## Requisitos

- Go 1.23 o superior.
- Sin Docker obligatorio: se compila y ejecuta como binario nativo.

## Estructura

```
backend/
├── cmd/api/                 # Punto de entrada del servicio
├── internal/
│   ├── api/                 # Router, middlewares y handlers
│   ├── auth/                # Verificación de JWT (ES256/JWKS y HS256) y contexto
│   ├── config/              # Carga y validación de configuración
│   ├── domain/              # IDs, roles, permisos, reglas de flujo y tipos de negocio
│   ├── storage/             # Buckets privados: Supabase Storage y memoria (dev/pruebas)
│   ├── store/memoria/       # Repositorios en memoria (dev y pruebas)
│   └── store/postgres/      # Repositorios sobre Supabase Postgres (pgx)
└── go.mod
```

## Comandos

```bash
cd backend
go build ./...
go vet ./...
go test ./...
go run ./cmd/api
```

Las pruebas de integración contra Supabase se omiten si no hay `TEST_DATABASE_URL`
ni `DATABASE_URL`:

```bash
set -a; . ../.env; set +a
go test ./internal/store/postgres/... -v
```

## Variables de entorno

Se leen del `.env` de la raíz del repositorio. Cada variable acepta el nombre
canónico del proyecto y, cuando aplica, su alias histórico.

| Variable | Default | Uso |
|---|---|---|
| `APP_ENV` | `development` | `development`, `test` o `production` |
| `BACKEND_PORT` (alias `PORT`) | `8080` | Puerto HTTP |
| `SHUTDOWN_TIMEOUT` | `10s` | Espera de apagado ordenado |
| `CORS_ORIGINS` | `http://localhost:5173` | Orígenes permitidos, separados por coma |
| `DATABASE_URL` | — | Postgres (obligatoria en producción) |
| `SUPABASE_URL` | — | Proyecto Supabase (obligatoria en producción) |
| `SUPABASE_PUBLISHABLE_KEY` (alias `SUPABASE_ANON_KEY`) | — | Clave pública |
| `SUPABASE_SECRET_KEY` (alias `SUPABASE_SERVICE_ROLE_KEY`) | — | Solo servidor (obligatoria en producción) |
| `SUPABASE_JWKS_URL` | — | Claves públicas de Supabase Auth; valida tokens ES256 (obligatoria en producción) |
| `SUPABASE_JWT_SECRET` | — | Compatibilidad con proyectos que firman HS256 |
| `SUPABASE_JWT_AUD` | `authenticated` | Audiencia esperada del JWT |
| `USUARIOS_DEMO` | — | Perfiles en memoria `uuid\|email\|nombre\|rol`, separados por `;` (solo dev/test) |
| `PII_HASH_SECRET` | valor de desarrollo | Pepper para hashear correo/IP. En producción el servicio no arranca con el valor por defecto |
| `STORAGE_BUCKET_CV` | `cv` | Bucket privado de CV |
| `STORAGE_BUCKET_DESCRIPTORES` | `descriptores` | Bucket privado de descriptores |
| `STORAGE_BUCKET_INFORMES` | `informes` | Bucket privado de informes |
| `RATE_LIMIT_PUBLIC_PER_HOUR` | `5` | Límite por hora del endpoint público |
| `RATE_LIMIT_PUBLIC_BLOCK_AFTER` | `10` | Intentos antes del bloqueo temporal |

> Supabase firma los tokens de sesión con **ES256** y publica las claves en
> `SUPABASE_JWKS_URL`. Sin esa variable el servicio arranca, pero los endpoints
> autenticados responden `503 AUTH_NO_CONFIGURADA`.

> Con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` los documentos se guardan en los
> buckets privados de Supabase Storage (migración `20261019134652_storage_buckets.sql`).
> Sin ellas, en desarrollo se usan buckets en memoria (se pierden al reiniciar) y
> en producción el servicio no arranca.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/healthz` | Liveness del proceso |
| GET | `/readyz` | Estado de dependencias (DB, Storage) |
| GET | `/api/me` | Perfil y permisos de la sesión (Bearer JWT) |
| GET | `/api/postulaciones` | Triaje paginado (analista, admin) |
| GET | `/api/solicitudes` | Bandeja paginada según el rol de la sesión |
| GET | `/api/catalogos` | Familias, estados, reclutadores, ubicaciones, competencias y motivos |
| GET | `/api/metricas` | Agregados reales del dashboard |
| GET | `/api/public/familias` | Catálogo público de las 14 familias de cargo |
| POST | `/api/public/postulaciones` | Formulario público (`multipart/form-data` con `cv`); guarda el CV en el bucket privado antes de confirmar |
| POST | `/api/postulaciones/{id}/aceptar` | Crea la solicitud vinculada (idempotente) y le traspasa el CV |
| POST | `/api/postulaciones/{id}/rechazar` | `{ motivo }` de la lista cerrada |
| POST | `/api/solicitudes` | `multipart/form-data`: 12 campos + `cv` + `descriptor` (analista, admin) |
| GET | `/api/solicitudes/export.csv` | CSV con los filtros de la bandeja; neutraliza fórmulas |
| GET | `/api/solicitudes/{id}` | Detalle (404 si el rol no la ve) |
| PATCH | `/api/solicitudes/{id}` | `{ version, ...campos }`; 409 si otra persona guardó antes |
| DELETE | `/api/solicitudes/{id}` | `{ motivo }`; borrado lógico auditado |
| POST | `/api/solicitudes/{id}/transicion` | `{ destino }`; matriz por rol (jefatura no mueve) |
| GET/PUT | `/api/solicitudes/{id}/evaluacion` | Borrador persistente del informe (evaluador asignado, admin) |
| POST | `/api/solicitudes/{id}/evaluacion/aprobar` | `{ categoria, ajuste? }`; exige entrevista realizada e informe completo |
| GET | `/api/solicitudes/{id}/documentos` | Metadata de los documentos (sin rutas internas) |
| GET | `/api/documentos/{id}/download` | Descarga autorizada desde el bucket privado |
| GET | `/api/eventos` | Auditoría paginada (jefatura, admin) |
| GET | `/api/notificaciones` | Notificaciones del usuario de la sesión |
| POST | `/api/notificaciones/{id}/leer` · `/api/notificaciones/leer-todas` | Persiste la lectura |

Las respuestas usan el sobre `{ "data": ..., "meta": { page, perPage, total, pages } }`
y los errores `{ "error": { "code", "message" } }` (más `campos` en los `422`).

| Código HTTP | `error.code` | Cuándo |
|---|---|---|
| 400 | `ID_INVALIDO`, `SOLICITUD_INVALIDA` | UUID o cuerpo mal formado |
| 401 | `NO_AUTENTICADO`, `TOKEN_INVALIDO` | Sin sesión o token vencido |
| 403 | `SIN_PERMISOS` | El rol no puede hacer la acción |
| 404 | `NO_ENCONTRADO` | No existe o el rol no la puede ver |
| 409 | `CONFLICTO`, `TRANSICION_INVALIDA`, `ESTADO_INVALIDO` | Versión vieja o regla del flujo |
| 422 | `VALIDACION` | Datos inválidos, con detalle por campo |
| 502 | `ALMACENAMIENTO` | No se pudo guardar un archivo: nada queda confirmado |

## Estado

- [x] Base del servicio: configuración, router, middlewares, healthchecks.
- [x] Autenticación y resolución de rol (`REQ-API-05`, `REQ-SEC-02`, `REQ-BE-05`).
- [x] Endpoints públicos de postulación (`REQ-API-01`, `REQ-API-02`, `REQ-SEC-*`).
- [x] Persistencia sobre Supabase Postgres (`REQ-BE-04`, `REQ-BE-12`).
- [x] Listados de triaje, bandeja, catálogos y métricas (`REQ-API-07`, `REQ-API-11`, `REQ-API-25`, `REQ-API-33`).
- [x] Triaje, solicitudes, transiciones, evaluación, documentos, auditoría y notificaciones (`REQ-API-09/10`, `REQ-API-12` a `REQ-API-23`, `REQ-API-26` a `REQ-API-29`).
- [x] Almacenamiento privado con limpieza de huérfanos (`REQ-STO-01/04/06`).
- [ ] Subida de documentos adicionales, borrado de documentos y purga TTL por API (`REQ-API-22`, `REQ-API-24`, `REQ-API-34`).
- [ ] Gestión de usuarios por API (`REQ-API-30` a `REQ-API-32`).
