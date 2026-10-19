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
│   └── config/              # Carga y validación de configuración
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

## Estado

- [x] Base del servicio: configuración, router, middlewares, healthchecks.
- [ ] Autenticación y resolución de rol (`REQ-API-05`).
- [ ] Endpoints de negocio (`REQ-API-01` a `REQ-API-34`).
- [ ] Persistencia y transacciones (`REQ-BE-04`).
- [ ] Almacenamiento privado (`REQ-STO-*`).
