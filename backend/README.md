# Backend — AquaChile MVP funcional

API HTTP en Go para el MVP funcional de Reclutamiento y Selección.
Contrato y alcance en [`docs/backend/REQUERIMIENTOS_MVP.md`](../docs/backend/REQUERIMIENTOS_MVP.md).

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
│   ├── domain/              # IDs, roles, permisos y tipos de negocio
│   ├── store/memoria/       # Repositorios en memoria (dev y pruebas)
│   └── store/postgres/      # Repositorios sobre Supabase Postgres (pgx)
└── go.mod
```

## Comandos

```bash
cd backend
go build ./...
go vet ./...
go test ./... -skip TestIntegracion
go run ./cmd/api
```

Las pruebas de integracion contra Postgres solo aceptan `TEST_DATABASE_URL`
explicito. Sin ese valor se omiten; nunca usan `DATABASE_URL` como fallback.
Para validacion local sin BD, usar `-skip TestIntegracion` sin cargar `.env`.

Las pruebas `TestAceptacionHTTP*` usan `httptest`, repositorios en memoria y
fakes sinteticos sobre los endpoints existentes. Cubren control de acceso,
postulacion publica, archivo invalido, doble envio idempotente y listado interno.
No certifican Storage, persistencia en BD ni el flujo de negocio aun faltante.
El listado conserva el nombre previsto por contrato; no expone correo, IP ni
sus hashes.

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
| `PII_HASH_SECRET` | `dev-pepper-cambiar-en-produccion` | Pepper para hashear correo/IP (obligatorio cambiarlo en producción) |
| `STORAGE_BUCKET_CV` | `cv` | Bucket privado de CV |
| `STORAGE_BUCKET_DESCRIPTORES` | `descriptores` | Bucket privado de descriptores |
| `STORAGE_BUCKET_INFORMES` | `informes` | Bucket privado de informes |
| `RATE_LIMIT_PUBLIC_PER_HOUR` | `5` | Límite por hora del endpoint público |
| `RATE_LIMIT_PUBLIC_BLOCK_AFTER` | `10` | Intentos antes del bloqueo temporal |

> Supabase firma los tokens de sesión con **ES256** y publica las claves en
> `SUPABASE_JWKS_URL`. Sin esa variable el servicio arranca, pero `/api/me` queda
> deshabilitado.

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
| POST | `/api/public/postulaciones` | Formulario público (`multipart/form-data` con `cv`); rate limit y honeypot |

Las respuestas usan el sobre `{ "data": ..., "meta": { page, perPage, total, pages } }`
y los errores `{ "error": { "code", "message" } }`.

## Estado

- [x] Base del servicio: configuración, router, middlewares, healthchecks.
- [x] Autenticación y resolución de rol (`REQ-API-05`, `REQ-SEC-02`, `REQ-BE-05`).
- [x] Endpoints públicos de postulación (`REQ-API-01`, `REQ-API-02`, `REQ-SEC-*`).
- [x] Persistencia sobre Supabase Postgres (`REQ-BE-04`, `REQ-BE-12`).
- [x] Listados de triaje, bandeja, catálogos y métricas (`REQ-API-07`, `REQ-API-11`, `REQ-API-25`, `REQ-API-33`).
- [ ] Endpoints internos de negocio restantes (`REQ-API-12` a `REQ-API-24`, `REQ-API-26` a `REQ-API-34`).
- [ ] Almacenamiento privado (`REQ-STO-*`).
