# REQUERIMIENTOS — MVP funcional AquaChile

> **Actualización 2026-11-05 — documento histórico/propuesto.** La implementación vigente es **Express + TypeScript**, no Go. Este documento conserva el contrato propuesto y las decisiones; para el estado real y los endpoints vigentes ver [`backend/README.md`](../../backend/README.md), [`docs/entregas/SPRINTS.md`](../entregas/SPRINTS.md), [`docs/entregas/REGISTRO_APORTES.md`](../entregas/REGISTRO_APORTES.md) y [`CHANGELOG.md`](../../CHANGELOG.md). Una fila marcada como “aprobado” significa decisión tomada, **no necesariamente implementada**.
>
> **Estado:** decisiones de arquitectura **aprobadas** por el Líder Técnico (ARQ-02, ARQ-03, ARQ-04). Las decisiones que dependen del rol de datos siguen `por confirmar` y se cierran con Jeremy (DB-02, DB-03, DB-05, DB-07).
> **Fuente:** `docs/arquitectura/ALCANCE_MVP.md`, `docs/frontend/ERS.md`, `docs/arquitectura/ARQUITECTURA.md`, `docs/arquitectura/FLUJO.md`, `docs/producto-m365/CHECKLIST_ETAPA2.md`, tablero **Project #4 — AquaChile** y revisión del código de `main` (`515b915`).
> **Uso:** listado consumible para convertir en issues, contratos de API, migraciones y pruebas. No reemplaza al ERS ni al ALCANCE; los complementa y cubre lo que hoy queda **fuera del tablero**.
>
> **Convención de IDs:** `REQ-<AREA>-NN`. Cada requisito indica si ya está cubierto por una tarea del tablero o si es **nuevo**.
>
> **Leyenda de estado:** `propuesto` (borrador), `por confirmar` (decisión pendiente), `aprobado` (listo para implementar).
>
> **Reparto de roles:** este documento fija decisiones de arquitectura (rol `arquitectura`). El modelo de datos, las migraciones, las políticas RLS y las funciones transaccionales son del rol `datos` (Jeremy) y no se entregan en esta rama: se documentan como contrato para DB-02, DB-03, DB-04 y DB-07.

---

## 0. Resumen ejecutivo

El tablero Project #4 cubre los flujos principales (postular, triar, solicitud, bandeja, Planner, informe, archivos, métricas, auditoría, sesión y datos). Esta lista agrega lo que **no** está en el tablero y que es necesario para que el MVP termine funcionando de verdad:

1. **Backend Go y capa servidor** para ingreso público, autorización, transacciones, archivos y métricas.
2. **UUID correctos de punta a punta** (sin hash ni conversión a número).
3. **Roles, cuentas y matriz de permisos** con cuentas reales de prueba.
4. **Catálogo de APIs** que el frontend debe consumir.
5. **Migraciones, tablas y políticas** faltantes.
6. **Provisioning de usuarios, cutover a producción y despliegue**.
7. **Documentación final** que reemplace el discurso de demo.

### 0.1 Estado real al 2026-11-05

| Capacidad | Estado | Evidencia |
|---|---|---|
| Salud y readiness | Implementado | `GET /api/salud`, `GET /api/salud/ready` |
| Login demo y sesión | Parcial: correo, `x-usuario-id`, localStorage; sin password/JWT | `backend/src/modules/auth/auth.routes.ts`, `frontend/src/context/SesionContext.tsx` |
| Usuarios y roles | Implementado en API/UI; RLS por usuario pendiente | `backend/src/middleware/sesion.ts`, `frontend/src/context/SesionContext.tsx` |
| Candidatos | CRUD, búsqueda y formulario | `backend/src/modules/candidatos/*` |
| Solicitudes | Alta, edición, detalle, filtros, paginación y transiciones | `backend/src/modules/solicitudes/*` |
| Postulaciones | Persistencia, consentimiento, honeypot, rate limit y triaje; CV como URL o documento | `backend/src/modules/postulaciones/*` |
| Evaluaciones | Persistencia, borrador/completada, permisos y trigger de cierre | `backend/src/modules/evaluaciones/*`, `supabase/migrations/*` |
| Dashboard | Cuatro KPIs SQL y últimas cinco solicitudes | `backend/src/modules/dashboard/*` |
| Planner | Cuatro etapas persistentes y fecha de entrevista | `backend/src/modules/solicitudes/*`, `frontend/src/pages/PlannerPage.tsx` |
| Documentos | Carga, extracción de texto y descarga autenticada; binario en `bytea` | `backend/src/modules/documentos/*`, `frontend/src/pages/ArchivosPage.tsx` |
| Asistente Salmi | Servicio interno, guardrails, fallback, historial y widget | `asistente/`, `backend/src/modules/asistente/*` |
| Storage/retención | **No implementado** | ARQ-05/DB-05 |
| Auditoría/notificaciones | **No implementado** | DB-06/DEV-07 |
| M365 | **No implementado**; solo diseño | `docs/producto-m365/*` |
| Despliegue | k3s + GHCR + Cloudflare; aceptación pendiente | `k8s/`, `docs/despliegue/K3S.md` |
| Pruebas | 43 archivos, 176 pruebas; sin E2E persistido | `.github/workflows/ci.yml` |

**Endpoints vigentes:** `/api/salud`, `/api/auth/login`, `/api/usuarios`, `/api/candidatos`, `/api/solicitudes`, `/api/evaluaciones`, `/api/dashboard`, `/api/public/postulaciones`, `/api/postulaciones`, `/api/documentos`, `/api/asistente`.

**No implementado:** `eventos`, notificaciones, Storage, retención/anonimización, auth real, M365 y E2E.

---

## 1. Decisiones base

| # | Decisión | Estado | Impacto |
|---|---|---|---|
| D-01 | Arquitectura de ejecución vigente: **Express + TypeScript + PostgreSQL (Supabase) + k3s**; Storage privado pendiente. | **implementado** (ARQ-02); Storage **pendiente** (ARQ-05) | ARQ-02, ARQ-05 |
| D-02 | Identidad vigente: **login demo por correo**; el rol se resuelve desde la tabla `usuarios`. Auth real (Supabase Auth/JWT) pendiente. | **parcial** (DEV-01) | ARQ-02/ARQ-04/DEV-01 |
| D-03 | Los IDs de negocio son **UUID**; no se hashean ni se convierten a entero. | **aprobado** (DEV-02) | DEV-02 |
| D-04 | Hashing solo para PII (correo/IP) si se mantiene el requisito de privacidad; **nunca** para IDs. | **aprobado** (ARQ-02): la API hashea correo e IP con pepper y nunca devuelve los hashes | ARQ-02/DB-02 |
| D-05 | Almacenamiento: **Supabase Storage privado** con URLs firmadas; no blobs públicos. | **pendiente** (ARQ-05) | ARQ-05 |
| D-06 | Retención/TTL: job programado en el servidor (pg_cron o worker), no en el navegador. | **pendiente** (DB-05) | DB-05 |
| D-07 | Despliegue: frontend, backend y asistente en **k3s** (Oracle Cloud), imágenes en GHCR y Cloudflare Tunnel. | **implementado** (OPS-01); aceptación **pendiente** (ARQ-06) | ARQ-06 |
| D-08 | Nada de Graph/SharePoint/Planner externo/correo/LLM en este MVP. | aprobado por ARQ-01 | alcance |

---

## 2. Requisitos de UUID

Motivación: hoy `frontend/src/lib/api-client.ts` convierte UUID a un entero con `idNumerico()`, lo que rompe la identidad y puede colisionar. El UUID ya es único; no necesita hash ni conversión.

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-UUID-01 | Toda PK y FK de negocio es `uuid` con `default gen_random_uuid()`; nunca `serial`/`int`. | propuesto | DB-02 |
| REQ-UUID-02 | Go usa `github.com/google/uuid`: parsea, valida y serializa como string. Prohibido convertir a `int`. | propuesto | DEV-02 / nuevo backend |
| REQ-UUID-03 | El frontend tipa los IDs como `string` y los usa como `key`, parámetro de ruta y query. Eliminar `idNumerico()`. | propuesto | DEV-02 |
| REQ-UUID-04 | No se hashea un UUID para obtener otro identificador. La unicidad la garantiza el generador + constraint `unique`/`primary key`. | propuesto | DB-02 / DEV-02 |
| REQ-UUID-05 | La respuesta de la API entrega siempre el UUID original (`"id": "8f14e45f-..."`). Los estados, eventos y documentos referencian UUIDs. | propuesto | DEV-02 |
| REQ-UUID-06 | La idempotencia se resuelve con constraint único o header `Idempotency-Key`, no con hash de UUID. | propuesto | DB-04 |
| REQ-UUID-07 | Pruebas: round-trip de UUID (crear → listar → detalle) y verificación de que aceptar dos veces no genera dos solicitudes. | propuesto | DEV-08 / DB-07 |
| REQ-UUID-08 | Hashing de PII (si se mantiene): `correo_hash` e `ip_hash` con sal secreta **en servidor**; jamás se usan como ID ni se exponen. | por confirmar | ARQ-02 / D-04 |

> **Nota:** `correo_hash` e `ip_hash` del esquema actual son datos de privacidad, no identificadores. Se pueden conservar, reemplazar por un identificador opaco o eliminar si el equipo decide no hashear; lo que no se puede hacer es hashear el UUID.

---

## 3. Modelo de datos requerido

### 3.1 Tablas nuevas

| ID | Tabla | Campos mínimos | Notas |
|---|---|---|---|
| REQ-DB-01 | `usuarios` | `id uuid pk` (= `auth.users.id`), `email`, `nombre`, `rol` (enum), `activo bool`, `created_at`, `updated_at` | Fuente confiable del rol; nunca `user_metadata`. |
| REQ-DB-02 | `asignaciones` | `id uuid`, `solicitud_id uuid fk`, `evaluador_id uuid fk usuarios`, `asignado_por uuid`, `created_at`, unique(`solicitud_id`,`evaluador_id`) | Permite evaluador asignado y RLS por asignación. |
| REQ-DB-03 | `evaluaciones` | `id uuid`, `solicitud_id uuid unique fk`, `evaluador_id uuid`, `notas text`, `competencias jsonb` (5 escalas + cita), `evidencia text`, `sintesis text`, `fortalezas text`, `brechas text`, `ajuste enum`, `categoria enum`, `estado` (borrador/aprobada), `aprobada_por uuid`, `aprobada_at`, `created_at`, `updated_at` | Hoy esas notas viven solo en memoria. |
| REQ-DB-04 | `documentos` | `id uuid`, `solicitud_id uuid`, `postulacion_id uuid`, `tipo enum` (cv/descriptor/informe/entrevista), `storage_path`, `nombre_original`, `mime`, `bytes`, `subido_por uuid`, `created_at`, `deleted_at` | Reemplaza nombres simulados (`CV.pdf`, `descriptor.pdf`). |
| REQ-DB-05 | `notificaciones` | `id uuid`, `usuario_id uuid fk`, `tipo`, `texto`, `solicitud_id uuid null`, `leida_at timestamptz null`, `created_at` | Persistencia y lectura por usuario. |

### 3.2 Cambios a tablas existentes

| ID | Tabla | Cambio | Notas |
|---|---|---|---|
| REQ-DB-06 | `postulaciones_publicas` | Agregar `consent_at timestamptz not null`, `user_agent text`, `anonimizada_at timestamptz null`; revisar `correo_hash` (unique o no) y `cv_ref` (usar `documentos.storage_path`). | El formulario actual no persiste consentimiento ni archivo. |
| REQ-DB-07 | `solicitudes_evaluacion` | Cambiar `fecha_entrevista text` → `timestamptz` (o `date` + `hora`); agregar `deleted_at timestamptz null`; reemplazar `analista_solicitante text` por `analista_id uuid fk`; agregar `evaluador_id uuid null`. | Tipos correctos y borrado lógico. |
| REQ-DB-08 | `candidatos` | Normalizar nombre (`nombre_normalizado`) con índice único o regla de deduplicación. | Evita duplicados en el talent pool. |
| REQ-DB-09 | `eventos` | Agregar `actor_id uuid null`, `entidad text`, `entidad_id uuid`, `accion text`; tabla inmutable (sin políticas de update/delete). | Auditoría no falsificable y con actor real. |
| REQ-DB-10 | `familias_cargo_plantillas` | Mantener catálogo de 14 familias; `cell_mapping` queda para fase M365. | Sin cambios funcionales ahora. |

### 3.3 Migraciones y RLS

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-DB-11 | Versionar migraciones en `supabase/migrations/` (`0001_...`, `0002_...`); no reaplicar `schema.sql` sobre la base conectada. | propuesto | DB-02 |
| REQ-DB-12 | Habilitar RLS en **todas** las tablas; eliminar `policies_demo.sql` o marcarlo como no aplicable. | propuesto | DB-03 |
| REQ-DB-13 | Políticas por `auth.uid()` y rol de `usuarios`; jefatura solo lectura; público solo inserta su postulación; nadie lee postulaciones ajenas. | propuesto | DB-03 |
| REQ-DB-14 | Escrituras transaccionales vía función/RPC o API Go: aceptar (postulación + solicitud + evento), crear solicitud (candidato + solicitud + documentos), aprobar (evaluación + estado + evento). | propuesto | DB-04 / REQ-BE-04 |
| REQ-DB-15 | Máquina de estados validada en servidor para el Planner; una transición no autorizada debe fallar aunque el cliente la envíe. | propuesto | DB-04 / REQ-BE-05 |
| REQ-DB-16 | Pruebas negativas con dos analistas, un evaluador, jefatura y anónimo. | propuesto | DB-03 / DB-07 |
| REQ-DB-17 | Índices para filtros y métricas: estado, familia, reclutador, fechas, `solicitud_id`, `usuario_id`, `leida_at`. | propuesto | DB-02 / DB-06 |

---

## 4. Roles, cuentas y permisos

### 4.1 Roles

| Rol | Quién | Alcance |
|---|---|---|
| `postulante` (público) | Cualquier persona, sin cuenta | Crear su propia postulación; sin lectura interna. |
| `analista` | Reclutamiento y Selección | Triage, creación de solicitudes, edición de las propias, seguimiento. |
| `evaluador` | Psicólogo/a | Solicitudes asignadas, evaluación, aprobación y envío. |
| `jefatura` | Supervisión | Solo lectura y métricas; sin edición ni aprobación. |
| `admin` | Administración técnica | Usuarios, catálogos, auditoría y soporte; **no** aprueba informes (recomendado). |

> **Decisión pendiente:** confirmar si `admin` puede aprobar. El ERS dice que solo el evaluador aprueba; hoy `puedeAprobar()` permite `admin`.

### 4.2 Cuentas de prueba (ficticias)

| Cuenta | Rol | Para probar |
|---|---|---|
| `analista1@aquademo.cl` | analista | Triaje, creación de solicitudes, aislamiento (solo las propias). |
| `analista2@aquademo.cl` | analista | Prueba negativa de aislamiento entre analistas. |
| `evaluador1@aquademo.cl` | evaluador | Evaluación y aprobación de asignadas. |
| `evaluador2@aquademo.cl` | evaluador | Prueba negativa de asignación. |
| `jefatura1@aquademo.cl` | jefatura | Lectura y métricas; verificar que no puede escribir. |
| `admin1@aquademo.cl` | admin | Usuarios, catálogos y auditoría. |

Reglas: sin PII real, sin correos corporativos reales, sin datos de personas reales. Estas cuentas son de pruebas y quedan documentadas como tales.

### 4.3 Matriz de permisos

| Recurso / acción | público | analista | evaluador | jefatura | admin |
|---|---|---|---|---|---|
| Crear postulación pública | ✅ (solo la propia) | — | — | — | — |
| Ver postulaciones pendientes | ❌ | ✅ | ❌ | ❌ | ✅ |
| Aceptar/rechazar postulación | ❌ | ✅ | ❌ | ❌ | ✅ |
| Crear solicitud de evaluación | ❌ | ✅ | ❌ | ❌ | ✅ |
| Ver solicitud | ❌ | ✅ (propias) | ✅ (asignadas) | ✅ (todas, lectura) | ✅ |
| Editar 12 campos | ❌ | ✅ (propias) | ✅ (asignadas) | ❌ | ✅ |
| Mover estado (Planner) | ❌ | ✅ (transiciones permitidas) | ✅ (transiciones permitidas) | ❌ | ✅ |
| Guardar evaluación | ❌ | ❌ | ✅ (asignadas) | ❌ | ✅ |
| Aprobar y enviar | ❌ | ❌ | ✅ | ❌ | ❌ (recomendado) |
| Subir documentos | ✅ (solo CV al postular) | ✅ | ✅ | ❌ | ✅ |
| Descargar CV/descriptor/informe | ❌ | ✅ (propias) | ✅ (asignadas) | ✅ (lectura) | ✅ |
| Ver métricas | ❌ | ✅ (propias) | ✅ (propias) | ✅ (todas) | ✅ (todas) |
| Ver auditoría | ❌ | ❌ | ❌ | ✅ (lectura) | ✅ |
| Notificaciones | ❌ | ✅ (propias) | ✅ (propias) | ✅ (propias) | ✅ |
| Administrar usuarios/roles | ❌ | ❌ | ❌ | ❌ | ✅ |

### 4.4 Transiciones de estado

| Desde | Hacia | Quién | Condición |
|---|---|---|---|
| Evaluación Recibida | Entrevista Agendada | analista, evaluador, admin | Fecha de entrevista informada. |
| Entrevista Agendada | Entrevista Realizada | evaluador, admin | — |
| Entrevista Realizada | Informe enviado | evaluador | Evaluación completa + categoría + aprobación. |
| Cualquier estado | Corrección | admin | Deja evento de auditoría con motivo. |
| — | Saltos no listados | nadie | Rechazado por servidor (`INVALID_TRANSITION`). |

---

## 5. APIs requeridas (Go)

Convenciones generales:

- Base: `/api`. Autenticación: `Authorization: Bearer <jwt>` de Supabase Auth.
- Formato: JSON `{ "data": ..., "meta": {...} }`; errores `{ "error": { "code", "message", "details" } }`.
- Paginación: `?page=1&perPage=25`; respuesta `meta: { page, perPage, total, pages }`.
- Idempotencia: header `Idempotency-Key` en POST críticos.
- Fechas ISO-8601 UTC; el servidor formatea en `America/Santiago` para métricas.
- Auditoría: toda escritura genera evento con `actor_id` del JWT.

### 5.1 Público y salud

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-01 | `POST /api/public/postulaciones` | público | multipart: nombre, correo, cargo, familia, consentimiento, CV | `202 { data: { id } }` genérico | Rate limit, honeypot, validación de archivo, hash PII, guarda documento. |
| REQ-API-02 | `GET /api/public/familias` | público | — | lista 14 familias | Catálogo para el formulario. |
| REQ-API-03 | `GET /healthz` | interno | — | `200 ok` | Liveness. |
| REQ-API-04 | `GET /readyz` | interno | — | `200/503` | Verifica DB y Storage. |

### 5.2 Sesión y perfil

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-05 | `GET /api/me` | autenticado | — | usuario + rol + permisos | El frontend deja de usar selector de rol. |
| REQ-API-06 | `POST /api/auth/logout` | autenticado | — | `204` | Opcional si el frontend usa Supabase Auth directo. |

### 5.3 Postulaciones y triaje

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-07 | `GET /api/postulaciones` | analista, admin | `?estado=PENDIENTE&page&perPage` | lista con `expires_at` y SLA | Orden por antigüedad; alerta SLA > 2 días. |
| REQ-API-08 | `GET /api/postulaciones/{id}` | analista, admin | — | detalle | Incluye documentos. |
| REQ-API-09 | `POST /api/postulaciones/{id}/aceptar` | analista, admin | `Idempotency-Key` | solicitud creada + evento | Transaccional; doble aceptación = una solicitud. |
| REQ-API-10 | `POST /api/postulaciones/{id}/rechazar` | analista, admin | `{ motivo }` | postulación + evento | Motivo de lista cerrada y actor real. |

### 5.4 Solicitudes, bandeja y Planner

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-11 | `GET /api/solicitudes` | autenticado | filtros + paginación | lista según rol | Reemplaza el filtrado en memoria. |
| REQ-API-12 | `POST /api/solicitudes` | analista, admin | multipart + 12 campos | solicitud | Atómico: candidato + solicitud + documentos. |
| REQ-API-13 | `GET /api/solicitudes/{id}` | autenticado | — | detalle completo | Incluye evaluación y documentos. |
| REQ-API-14 | `PATCH /api/solicitudes/{id}` | analista, evaluador, admin | campos editables | solicitud + evento | Con control de conflicto/versión. |
| REQ-API-15 | `DELETE /api/solicitudes/{id}` | analista, admin | `{ motivo }` | `204` + evento | Borrado lógico (`deleted_at`). |
| REQ-API-16 | `POST /api/solicitudes/{id}/transicion` | analista, evaluador, admin | `{ destino, motivo? }` | estado + evento | Valida la matriz de 4.4. |
| REQ-API-17 | `GET /api/solicitudes/export.csv` | analista, jefatura, admin | filtros | CSV escapado | Sin inyección de fórmulas/CSV. |

### 5.5 Evaluación y aprobación

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-18 | `GET /api/solicitudes/{id}/evaluacion` | autenticado | — | evaluación | Borrador o aprobada. |
| REQ-API-19 | `PUT /api/solicitudes/{id}/evaluacion` | evaluador (asignado), admin | notas, competencias, evidencia, síntesis, fortalezas, brechas, ajuste | evaluación | Guarda borrador persistente. |
| REQ-API-20 | `POST /api/solicitudes/{id}/evaluacion/aprobar` | evaluador | `{ categoria, ajuste }` | estado Informe enviado + evento | Exige evaluación completa y rol. Sin correo ficticio. |

### 5.6 Documentos

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-21 | `GET /api/solicitudes/{id}/documentos` | autenticado con acceso | — | lista de documentos | Metadata, no bytes. |
| REQ-API-22 | `POST /api/solicitudes/{id}/documentos` | analista, evaluador, admin | multipart `{ tipo, archivo }` | documento | Valida tipo/tamaño; bucket privado. |
| REQ-API-23 | `GET /api/documentos/{id}/download` | autorizado | — | URL firmada o stream | Denegar aunque se conozca la ruta. |
| REQ-API-24 | `DELETE /api/documentos/{id}` | admin / job TTL | — | `204` + evento | Retención y anonimización. |

### 5.7 Métricas, auditoría y notificaciones

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-25 | `GET /api/metricas` | analista, evaluador, jefatura, admin | rango de fechas | resumen, familia int/ext, reclutador, mes, timing | Datos reales; sin 755/2 días fijos. |
| REQ-API-26 | `GET /api/eventos` | jefatura, admin | filtros + paginación | auditoría | No falsificable desde cliente. |
| REQ-API-27 | `GET /api/notificaciones` | autenticado | — | propias | Filtradas por usuario. |
| REQ-API-28 | `POST /api/notificaciones/{id}/leer` | autenticado | — | notificación | Persiste lectura. |
| REQ-API-29 | `POST /api/notificaciones/leer-todas` | autenticado | — | `204` | — |

### 5.8 Administración

| ID | Método y ruta | Quién | Entrada | Salida | Notas |
|---|---|---|---|---|---|
| REQ-API-30 | `GET /api/usuarios` | admin | filtros | usuarios | Sin exponer tokens. |
| REQ-API-31 | `POST /api/usuarios` | admin | `{ email, nombre, rol }` | usuario | Invitación/provisión. |
| REQ-API-32 | `PATCH /api/usuarios/{id}` | admin | `{ rol, activo }` | usuario | Cambio de rol auditado. |
| REQ-API-33 | `GET /api/catalogos` | autenticado | — | familias, reclutadores, ubicaciones, estados, competencias, motivos | Fuente única. |
| REQ-API-34 | `POST /api/admin/purga` | admin / cron | `{ ahora? }` | resumen de purga | Ejecuta TTL/anonimización. |

### 5.9 Códigos de error

`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INVALID_TRANSITION`, `FILE_TOO_LARGE`, `UNSUPPORTED_TYPE`, `PERSISTENCE_ERROR`, `STORAGE_ERROR`, `INTERNAL_ERROR`.

---

## 6. Requisitos del backend Go

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-BE-01 | Crear `backend/` con Go 1.23+, `cmd/api/main.go`, `internal/` (config, http, auth, domain, store, storage, jobs), `go.mod`. | propuesto | **nuevo** (DEV-09) |
| REQ-BE-02 | Librerías: router (`chi`/`gin`), `pgx/v5`, `google/uuid`, cliente Supabase Storage, `golang-jwt`/JWKS, `slog`. | propuesto | nuevo |
| REQ-BE-03 | Config por entorno: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (solo servidor), `SUPABASE_JWT_SECRET`, `DATABASE_URL`, `STORAGE_BUCKETS`, `CORS_ORIGINS`, `RATE_LIMIT_*`, `TZ=America/Santiago`. | propuesto | nuevo / ARQ-02 |
| REQ-BE-04 | Escrituras críticas en transacción: aceptar, crear solicitud, aprobar. Sin registros parciales. | propuesto | DB-04 / nuevo |
| REQ-BE-05 | Middleware de autorización que resuelve el rol desde `usuarios` y valida cada ruta/acción (la matriz de §4.3 es el contrato). | propuesto | nuevo / DEV-01 |
| REQ-BE-06 | Rate limit por IP para el endpoint público (5/h, bloqueo 24h tras 10 intentos) y validación estricta de archivos. | propuesto | DEV-03 / nuevo |
| REQ-BE-07 | CORS restringido al dominio del portal; respuestas genéricas que no revelan duplicados. | propuesto | ARQ-02 / nuevo |
| REQ-BE-08 | Subida/descarga de archivos contra Storage privado con URLs firmadas de corta duración. | propuesto | DB-05 / nuevo |
| REQ-BE-09 | Job de purga TTL/anonimización idempotente y observable (log + evento). | propuesto | DB-05 / nuevo |
| REQ-BE-10 | Logs estructurados con `request_id`, sin PII, sin tokens, sin cuerpos sensibles. | propuesto | nuevo |
| REQ-BE-11 | `/healthz` y `/readyz`; timeouts, límites de tamaño de body y de multipart. | propuesto | nuevo |
| REQ-BE-12 | Pruebas unitarias de handlers y de reglas; pruebas de integración contra Supabase de pruebas. | propuesto | DEV-08 / nuevo |
| REQ-BE-13 | Documento OpenAPI (`backend/openapi.yaml`) como contrato consumible por el frontend. | propuesto | ARQ-03 / nuevo |

> Nota: `docs/producto-m365/CHECKLIST_ETAPA2.md` dice “sin Docker”. El backend puede desplegarse como binario nativo; Docker queda opcional.

---

## 7. Requisitos de almacenamiento y retención

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-STO-01 | Buckets privados: `cv`, `descriptores`, `informes` (y `entrevistas` si aplica). Sin acceso público. | propuesto | DB-05 |
| REQ-STO-02 | Límites y tipos: CV PDF/DOC/DOCX ≤ 5 MB; descriptor e informe según política (definir). | propuesto | DB-05 / ARQ-05 |
| REQ-STO-03 | Políticas de Storage por usuario/asignación y por rol. | propuesto | DB-05 |
| REQ-STO-04 | Descarga solo con URL firmada y autorización; denegar por ruta directa. | propuesto | DB-05 / DEV-06 |
| REQ-STO-05 | TTL: PENDIENTE 15 días → EXPIRADA + anonimización + borrado de CV; RECHAZADA a 30 días; ACEPTADA hereda retención interna. | propuesto | DB-05 |
| REQ-STO-06 | Limpieza de documentos huérfanos y manejo de carga fallida. | propuesto | DB-05 / ARQ-05 |
| REQ-STO-07 | Antivirus fuera de alcance; documentar como riesgo aceptado. | aprobado | ARQ-01 |

---

## 8. Requisitos de seguridad

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-SEC-01 | Sin claves privilegiadas en el navegador; la `service_role` solo existe en el servidor. | propuesto | ARQ-02 |
| REQ-SEC-02 | Rol desde tabla `usuarios`; nunca desde `user_metadata`, `localStorage` ni el cuerpo de la petición. | propuesto | DB-03 / DEV-01 |
| REQ-SEC-03 | RLS en todas las tablas + validación de rol en Go (defensa en profundidad). | propuesto | DB-03 / REQ-BE-05 |
| REQ-SEC-04 | Auditoría inmutable con `actor_id` del JWT. | propuesto | DB-06 / REQ-DB-09 |
| REQ-SEC-05 | Sin PII ni CV reales en repo, issues, PR, logs o pruebas. | aprobado | gobernanza |
| REQ-SEC-06 | Secretos solo por entorno; nombres en el repo, valores fuera. | aprobado | gobernanza |
| REQ-SEC-07 | Validación de tipos de archivo también en servidor (no confiar en el navegador). | propuesto | DEV-03 / REQ-BE-06 |
| REQ-SEC-08 | Respuestas de error que no filtran existencia de registros ni datos de terceros. | propuesto | REQ-BE-07 |

---

## 9. Requisitos de frontend para consumir la API

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-FE-01 | Cliente API único (`api-client`) contra Go; eliminar el fallback silencioso a fixtures en modo real. | propuesto | DEV-02 |
| REQ-FE-02 | Estados de carga, vacío, error y reintento visibles; una lista vacía permanece vacía. | propuesto | DEV-02 |
| REQ-FE-03 | Sesión con Supabase Auth; guardas de ruta y `/admin` protegido. Eliminar el selector de rol. | propuesto | DEV-01 |
| REQ-FE-04 | IDs como `string`/UUID; eliminar `idNumerico()` y las conversiones numéricas. | propuesto | DEV-02 / REQ-UUID-03 |
| REQ-FE-05 | Ningún toast de éxito sin confirmación del servidor; eliminar textos de correo/Planner/SharePoint no implementados. | propuesto | DEV-06 / DEV-07 |
| REQ-FE-06 | Subida de CV/descriptor vía API; descarga por URL firmada. | propuesto | DEV-03 / DEV-06 |
| REQ-FE-07 | Filtros, orden y paginación contra el servidor; búsqueda con debounce. | propuesto | DEV-04 |
| REQ-FE-08 | Métricas y auditoría desde la API; sin 755/2 días hard-codeados. | propuesto | DEV-07 |
| REQ-FE-09 | Notificaciones persistentes filtradas por usuario. | propuesto | DEV-07 |
| REQ-FE-10 | CSV generado/escapado de forma segura. | propuesto | DEV-04 |

---

## 10. Requisitos de métricas

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-MET-01 | Conteo total y por categoría desde datos reales (sin 755 fijo). | propuesto | DB-06 / DEV-07 |
| REQ-MET-02 | Distribución por familia interno/externo. | propuesto | DB-06 |
| REQ-MET-03 | Carga por reclutador. | propuesto | DB-06 |
| REQ-MET-04 | Tendencia mensual por rango real de fechas. | propuesto | DB-06 |
| REQ-MET-05 | Timing promedio = `fecha_envio - fecha_solicitud`, con nulos y zona horaria. | propuesto | DB-06 |
| REQ-MET-06 | Agregados autorizados; una vista no expone registros individuales. | propuesto | DB-06 |

---

## 11. Requisitos de notificaciones

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-NOT-01 | Tabla `notificaciones` con RLS por destinatario. | propuesto | **nuevo** (DB-08) |
| REQ-NOT-02 | Eventos que generan notificación: postulación aceptada/rechazada, solicitud asignada, informe aprobado, invitación de usuario. | propuesto | nuevo |
| REQ-NOT-03 | Persistencia de lectura por usuario. | propuesto | DEV-07 |
| REQ-NOT-04 | Sin fuga entre usuarios. | propuesto | DB-03 / DEV-07 |

---

## 12. Requisitos de pruebas y evidencia

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-QA-01 | Unitarias de frontend con **Vitest** se mantienen verdes. | aprobado | DEV-08 |
| REQ-QA-02 | Pruebas de contrato de la API Go (request/response/errores). | propuesto | DEV-08 / **nuevo** |
| REQ-QA-03 | Integración real contra Supabase de pruebas (sin producción). | propuesto | DB-07 |
| REQ-QA-04 | E2E: postular → triar → crear solicitud → evaluar → aprobar, con recarga y verificación. | propuesto | DEV-08 |
| REQ-QA-05 | Pruebas negativas de RLS con dos analistas, evaluador, jefatura y anónimo. | propuesto | DB-03 |
| REQ-QA-06 | Doble envío / doble aceptación / doble aprobación idempotentes. | propuesto | DB-04 / REQ-BE-04 |
| REQ-QA-07 | Pruebas de error de red y de vacío; sin fallback silencioso. | propuesto | DEV-02 |
| REQ-QA-08 | Verificación post-deploy (smoke) y evidencia sanitizada. | propuesto | ARQ-06 / DEV-08 |
| REQ-QA-09 | Documentar comandos, alcance, resultados y fecha de cada corrida. | aprobado | gobernanza |

---

## 13. Requisitos de despliegue y operación

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-OPS-01 | Proyecto Supabase de **pruebas** separado del conectado; nunca escribir pruebas en producción. | propuesto | DB-07 |
| REQ-OPS-02 | Cutover a producción: backup, aplicar migraciones, verificar constraints/RLS, rollback documentado. | propuesto | **nuevo** (OPS-01) |
| REQ-OPS-03 | k3s: frontend y API en el clúster, Ingress `/` y `/api`, variables de entorno y secretos de Kubernetes. | propuesto | ARQ-06 / **nuevo** |
| REQ-OPS-04 | Hosting del backend Express con variables de entorno y healthcheck. | propuesto | nuevo |
| REQ-OPS-05 | CORS de la API limitado al dominio del frontend. | propuesto | REQ-BE-07 |
| REQ-OPS-06 | Job TTL programado y observable. | propuesto | REQ-BE-09 |
| REQ-OPS-07 | CI: jobs `Test Frontend` y `Test Backend` con Vitest y build. | propuesto | **nuevo** |
| REQ-OPS-08 | Evidencia de despliegue y verificación funcional post-merge. | propuesto | DEV-08 |
| REQ-OPS-09 | Repo público o acceso/docente o ZIP según exija la entrega. | por confirmar | **entrega** |
| REQ-OPS-10 | Datos de demo ficticios en el entorno que se presente (si se necesita demo visible). | por confirmar | **nuevo** |

---

## 14. Documentación final

| ID | Requisito | Estado | Cubierto por |
|---|---|---|---|
| REQ-DOC-01 | Actualizar `docs/frontend/ERS.md` al alcance vigente (hoy sigue declarando demo simulada). | propuesto | **nuevo** (DOC-01) |
| REQ-DOC-02 | Actualizar `README.md` (quitar “pendiente backend”, “datos simulados”, guía real de ejecución). | propuesto | **nuevo** |
| REQ-DOC-03 | Actualizar `docs/frontend/COBERTURA_TESTING.md` con las capas nuevas (API Express, integración, E2E, RLS). | propuesto | **nuevo** |
| REQ-DOC-04 | `docs/entregas/MANUAL_PRESENTACION.md` alineado al MVP funcional. | propuesto | **nuevo** |
| REQ-DOC-05 | Matriz de evidencia final por requisito y responsable. | propuesto | **nuevo** |

---

## 15. Trazabilidad: requisitos vs. tablero

| Requisito | Issue del tablero | Estado |
|---|---|---|
| UUID correctos | DEV-02 (#16) + DB-02 (#9) | Cubierto parcialmente; falta eliminar hash/número. |
| Roles y permisos | ARQ-04 (#5) + DB-03 (#10) + DEV-01 (#15) | Cubierto en modelo; falta matriz definitiva y cuentas. |
| Backend Go y API | ARQ-02 (#3) decide | **Nuevo:** DEV-09 “Implementar API Go y capa servidor”. |
| Migraciones y tablas nuevas | DB-02 (#9) | Ampliar con `usuarios`, `evaluaciones`, `documentos`, `notificaciones`, `deleted_at`, `consent_at`. |
| Transacciones y máquina de estados | DB-04 (#11) | Ampliar a Planner, creación de solicitud y aprobación. |
| Storage y TTL | DB-05 (#12) | Cubierto; falta bucket/políticas y job. |
| Métricas reales | DB-06 (#13) + DEV-07 (#21) | Cubierto. |
| Notificaciones persistidas | DEV-07 (#21) | **Nuevo:** DB-08 “Notificaciones persistentes”. |
| Provisioning de usuarios | — | **Nuevo:** OPS-02 “Provisionar cuentas y roles”. |
| Cutover a producción | DB-07 (#14) | **Nuevo:** OPS-01 “Cutover Supabase productivo y despliegue”. |
| Despliegue k3s + GHCR | ARQ-06 (#7) + DEV-08 (#22) | Ampliar con deploy real y smoke. |
| Documentación final | — | **Nuevo:** DOC-01 “Actualizar documentación final”. |
| E2E y RLS negativas | DB-07 (#14) + DEV-08 (#22) | Cubierto; falta definir entorno y secretos. |

### Issues nuevos propuestos

| Código | Título | Responsable sugerido | Depende de |
|---|---|---|---|
| DEV-09 | Implementar API Go y capa servidor (público, auth, transacciones, archivos) | Nico (+ Jeremy en datos) | ARQ-02, ARQ-03, ARQ-05, DB-02 |
| DB-08 | Notificaciones persistentes y RLS por destinatario | Jeremy | DB-02, DB-03 |
| DB-09 | Máquina de estados y escrituras atómicas en servidor | Jeremy | DB-02, DB-03, ARQ-04 |
| OPS-01 | Cutover a Supabase productivo y despliegue k3s | Vicente + Jeremy | DB-07, ARQ-06, DEV-08 |
| OPS-02 | Provisionar cuentas, roles y permisos iniciales | Jeremy + Nico | DB-03, DEV-01 |
| DOC-01 | Actualizar documentación final del MVP | Vicente | todas |

---

## 16. Criterio de “terminado” (checklist consumible)

- [ ] **UUID:** crear → listar → detalle conserva el mismo UUID; no hay conversión a número ni hash de ID.
- [ ] **Público:** la postulación persiste, el CV queda en bucket privado y no hay éxito falso ante error.
- [ ] **Antiabuso:** rate limit, honeypot y validación de archivo se aplican en servidor.
- [ ] **Triaje:** doble aceptación = una solicitud; rechazo exige motivo; auditoría con actor.
- [ ] **Solicitud/bandeja:** crear/editar/recargar persiste; permisos por rol; CSV escapado; borrado lógico.
- [ ] **Planner:** mover/recargar mantiene estado; transición no autorizada rechazada por servidor.
- [ ] **Evaluación:** guardar/recargar recupera todo; aprobar solo con rol y datos válidos; sin correo ficticio.
- [ ] **Archivos:** descarga solo autorizada y con URL firmada.
- [ ] **Métricas/auditoría/notificaciones:** datos reales, persistentes y filtrados por usuario.
- [ ] **Sesión:** sin sesión no hay rutas internas; rol desde servidor; logout efectivo.
- [ ] **Datos:** sin fallback silencioso; estados de carga/vacío/error.
- [ ] **Ops:** migraciones aplicadas con backup; k3s y API en producción; smoke test; rollback.
- [ ] **Pruebas:** CI verde + integración + E2E + RLS negativas + idempotencia.
- [ ] **Docs:** ERS, README, COBERTURA, MANUAL y evidencia actualizados.

---

## 17. Fuera de alcance (fase M365)

Graph/SharePoint/Planner externo, correo Exchange, Teams/Copilot, inyección LLM a Excel, Turnstile, antivirus y licencias E5. Ver `docs/arquitectura/ALCANCE_MVP.md` §4 y `docs/producto-m365/CHECKLIST_ETAPA2.md`.

---

## 18. Preguntas abiertas

1. ¿El backend Go se aloja en Render, Fly.io, Cloud Run u otro?
2. ¿Supabase Auth con magic link o email/contraseña para las cuentas internas?
3. ¿Se mantiene el hash de correo/IP (privacidad) o se reemplaza por identificador opaco?
4. ¿`admin` puede aprobar informes o solo el `evaluador`?
5. ¿Jefatura ve la auditoría o solo métricas?
6. ¿Habrá datos ficticios de demo en el entorno de presentación?
7. ¿El repositorio debe ser público para la entrega o se entrega por ZIP/acceso?
