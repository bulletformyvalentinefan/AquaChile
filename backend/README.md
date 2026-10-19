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
│   ├── auth/                # Verificación de JWT y contexto de sesión
│   ├── config/              # Carga y validación de configuración
│   ├── domain/              # IDs, roles, permisos y tipos de negocio
│   └── store/memoria/       # Repositorios en memoria (dev y pruebas)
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

## Variables de entorno

| Variable | Default | Uso |
|---|---|---|
| `APP_ENV` | `development` | `development`, `test` o `production` |
| `PORT` | `8080` | Puerto HTTP |
| `SHUTDOWN_TIMEOUT` | `10s` | Espera de apagado ordenado |
| `CORS_ORIGINS` | `http://localhost:5173` | Orígenes permitidos, separados por coma |
| `DATABASE_URL` | — | Postgres (obligatoria en producción) |
| `SUPABASE_URL` | — | Proyecto Supabase (obligatoria en producción) |
| `SUPABASE_ANON_KEY` | — | Clave pública |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Solo servidor (obligatoria en producción) |
| `SUPABASE_JWT_SECRET` | — | Validación de sesión (obligatoria en producción) |
| `SUPABASE_JWT_AUD` | `authenticated` | Audiencia esperada del JWT |
| `USUARIOS_DEMO` | — | Perfiles en memoria `uuid\|email\|nombre\|rol`, separados por `;` (solo dev/test) |
| `PII_HASH_SECRET` | `dev-pepper-cambiar-en-produccion` | Pepper para hashear correo/IP (obligatorio cambiarlo en producción) |
| `STORAGE_BUCKET_CV` | `cv` | Bucket privado de CV |
| `STORAGE_BUCKET_DESCRIPTORES` | `descriptores` | Bucket privado de descriptores |
| `STORAGE_BUCKET_INFORMES` | `informes` | Bucket privado de informes |
| `RATE_LIMIT_PUBLIC_PER_HOUR` | `5` | Límite por hora del endpoint público |
| `RATE_LIMIT_PUBLIC_BLOCK_AFTER` | `10` | Intentos antes del bloqueo temporal |

## Endpoints base

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/healthz` | Liveness del proceso |
| GET | `/readyz` | Estado de dependencias (DB, Storage) |
| GET | `/api/me` | Perfil y permisos de la sesión (Bearer JWT) |
| GET | `/api/public/familias` | Catálogo público de las 14 familias de cargo |
| POST | `/api/public/postulaciones` | Formulario público (`multipart/form-data` con `cv`); rate limit y honeypot |

## Estado

- [x] Base del servicio: configuración, router, middlewares, healthchecks.
- [x] Autenticación y resolución de rol (`REQ-API-05`, `REQ-SEC-02`, `REQ-BE-05`).
- [x] Endpoints públicos de postulación (`REQ-API-01`, `REQ-API-02`, `REQ-SEC-*`).
- [ ] Endpoints internos de negocio (`REQ-API-03` a `REQ-API-34`).
- [ ] Persistencia y transacciones (`REQ-BE-04`).
- [ ] Almacenamiento privado (`REQ-STO-*`).
