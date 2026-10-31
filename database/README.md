# Modelo de datos

Base PostgreSQL (Supabase) del MVP de evaluaciones psicolaborales. `schema.sql`
crea las tablas y `seed.sql` carga datos 100 % ficticios.

`schema.sql` elimina primero las tablas del esquema actual y las de versiones
anteriores, por lo que `pnpm --filter backend db:init` puede ejecutarse sobre
una base que todavía tenga el esquema previo.

## Diagrama entidad-relación

```mermaid
erDiagram
    USUARIOS ||--o{ SOLICITUDES : "es responsable de"
    CANDIDATOS ||--o{ SOLICITUDES : "tiene"
    SOLICITUDES ||--o| EVALUACIONES : "genera"

    USUARIOS {
        uuid id PK
        text nombre
        text correo UK
        text rol "admin | analista | evaluador | jefatura"
        timestamptz creado_en
    }

    CANDIDATOS {
        uuid id PK
        text nombre
        text correo UK
        text telefono
        text cargo
        text familia
        timestamptz creado_en
        timestamptz actualizado_en
    }

    SOLICITUDES {
        uuid id PK
        uuid candidato_id FK
        text cargo
        text familia
        date fecha_solicitud
        text estado "Pendiente | En proceso | Finalizada"
        uuid responsable_id FK
        text observaciones
        timestamptz creado_en
        timestamptz actualizado_en
    }

    EVALUACIONES {
        uuid id PK
        uuid solicitud_id FK,UK
        date fecha_evaluacion
        text resultado "Recomendado | Recomendado con observaciones | No recomendado"
        text observaciones
        text estado "Borrador | Completada"
        timestamptz creado_en
        timestamptz actualizado_en
    }

    POSTULACIONES {
        uuid id PK
        text nombre
        text correo
        text telefono
        text cargo
        text familia
        text mensaje
        text cv_url
        text estado "Pendiente | Aceptada | Rechazada"
        timestamptz consentimiento_en
        timestamptz creado_en
        timestamptz actualizado_en
    }
```

## Relaciones

- Un **candidato** puede tener muchas **solicitudes** (`solicitudes.candidato_id`).
- Un **usuario** evaluador o admin puede ser responsable de muchas **solicitudes**
  (`solicitudes.responsable_id`, opcional).
- Cada **solicitud** tiene como máximo una **evaluación**
  (`evaluaciones.solicitud_id` es `unique`); si se borra la solicitud, la
  evaluación se elimina en cascada.
- Una **postulación pública** no tiene FK: al aceptarse se crea o reutiliza un
  candidato y se genera una solicitud en estado `Pendiente`.

## Reglas de negocio

- Una solicitud nace en `Pendiente` y avanza a `En proceso` y luego a `Finalizada`.
- Solo se registra una evaluación cuando la solicitud está `En proceso`.
- Al marcar la evaluación como `Completada`, la solicitud pasa a `Finalizada`.
  El trigger `evaluaciones_finalizan_solicitud` hace ese cambio en la misma
  sentencia, para que no queden estados inconsistentes.
- Los catálogos de estados, resultados, roles y familias de cargo viven en
  `backend/src/catalogos.ts` y `frontend/src/lib/catalogos.ts`.

## RLS

Todas las tablas tienen *Row Level Security* activo y sin políticas. La API
pública de Supabase (`anon key`) no puede leer ni escribir; solo el backend
accede con la cadena de conexión de PostgreSQL.
