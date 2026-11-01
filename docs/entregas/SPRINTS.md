# Sprints — AquaChile

Los sprints son la unidad de entrega y de registro de cambios. Cada uno tiene un **milestone** en GitHub, un **issue de registro** en el Project #4 y una sección en el [`CHANGELOG.md`](../../CHANGELOG.md).

| Sprint | Fechas | Objetivo | Milestone | Registro | Estado |
|---|---|---|---|---|---|
| Sprint 0 — Fundaciones | 2026-09-28 → 2026-10-16 | ERS, prototipo, alcance MVP y CI inicial | [#1](https://github.com/bulletformyvalentinefan/AquaChileAPI/milestone/1) | [#49](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/49) | Cerrado |
| Sprint 1 — API, datos y frontend base | 2026-10-19 → 2026-10-28 | API, datos, frontend base y pivote a Express | [#2](https://github.com/bulletformyvalentinefan/AquaChileAPI/milestone/2) | [#50](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/50) | Cerrado |
| Sprint 2 — MVP fullstack, portal y Salmi | 2026-10-29 → 2026-10-31 | MVP fullstack, portal, Salmi y despliegue k3s | [#3](https://github.com/bulletformyvalentinefan/AquaChileAPI/milestone/3) | [#51](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/51) | Cerrado |
| Sprint 3 — Endurecimiento y entrega | 2026-11-01 → 2026-11-07 | Seguridad, datos, E2E, documentación y aceptación | [#4](https://github.com/bulletformyvalentinefan/AquaChileAPI/milestone/4) | [#52](https://github.com/bulletformyvalentinefan/AquaChileAPI/issues/52) | En desarrollo |

> **Regla de asignación:** los milestones de sprints pasados quedaron cerrados con sus entregables completados. Los issues que siguen abiertos se movieron al Sprint 3 como arrastre. El issue de registro conserva la historia de lo que se hizo en cada sprint.

---

## Sprint 0 — Fundaciones

**Fechas:** 2026-09-28 → 2026-10-16.

**Objetivo:** acordar el alcance, construir el prototipo y dejar la base documental y de CI.

**Entregado:**
- ERS v2, cobertura de testing y reorganización de documentación.
- Prototipo Vite + React + TypeScript + Tailwind con 9 vistas.
- Esquema Supabase, seed ficticio y RLS demo.
- CI inicial de pruebas y build.
- Matriz de alcance ARQ-01 y separación MVP/M365.

**Issues cerrados:** ARQ-01 (#2), ARQ-02 (#3), ARQ-03 (#4), ARQ-04 (#5).

**Métrica:** 21 commits, 1 autor canónico.

**Brecha principal:** el prototipo no persistía el flujo completo; la API real se aborda en el Sprint 1.

---

## Sprint 1 — API, datos y frontend base

**Fechas:** 2026-10-19 → 2026-10-28.

**Objetivo:** construir la API, el modelo de datos y la base del frontend; decidir el pivote tecnológico.

**Entregado:**
- API Go con auth JWT/JWKS, dominio, store Postgres y pruebas.
- Migraciones y políticas demo de Supabase.
- Frontend demo con Planner, Triaje, Bandeja, Archivos, Métricas y CSV.
- Monorepo `frontend` + `backend` + `asistente`.
- Backend Express con usuarios, candidatos, evaluaciones, dashboard y solicitudes.
- Pruebas de solicitudes y vistas.

**Issues abiertos y clasificados:** DB-01 a DB-07, DEV-01 a DEV-08. Avanzan DB-02, DEV-02, DEV-03 y DEV-04.

**Métrica:** 239 commits (Vicente 187, Nicolás 51, Jeremy 1).

**Decisión relevante:** el 28-oct se reemplaza la API Go por Express + TypeScript. El código Go queda como precedente histórico y **no está en el árbol actual**.

**Brecha principal:** persistencia real del flujo, auth, evaluación, dashboard, Storage y despliegue.

---

## Sprint 2 — MVP fullstack, portal y Salmi

**Fechas:** 2026-10-29 → 2026-10-31.

**Objetivo:** cerrar el MVP fullstack, el portal público, Salmi y el despliegue.

**Entregado:**
- Portal público, formulario y triaje de postulaciones.
- Auth demo, sesión, logout y permisos por rol.
- Candidatos y solicitudes persistentes.
- Evaluaciones y dashboard con datos reales.
- Migraciones versionadas y seed.
- Salmi con guardrails y widget de ficha.
- k3s, GHCR, Cloudflare Tunnel y CI por paquete.
- 22 archivos de test y 122 pruebas.

**Issues cerrados:** IA-01 (#43), IA-02 (#44), OPS-01 (#45), OPS-02 (#46), UI-01 (#47).

**Métrica:** 54 commits (Vicente 44, Jeremy 10).

**Brecha principal:** Storage privado, RLS por usuario/asignación, transacciones, auditoría, Planner, auth real, E2E y documentación.

---

## Sprint 3 — Endurecimiento y entrega

**Fechas:** 2026-11-01 → 2026-11-07.

**Objetivo:** cerrar las brechas P0/P1 y dejar el MVP listo para aceptación.

### Alcance

| Frente | Issues | Criterio de salida |
|---|---|---|
| Seguridad y datos | ARQ-05, DB-01, DB-02, DB-03, DB-04, DB-05, DB-06, DB-07 | Storage privado, RLS, transacciones, auditoría y validación en base real |
| Aplicación | DEV-01 a DEV-08 | Auth real, paginación, CV, bandeja, Planner, docs privados, auditoría y E2E |
| Entrega | ARQ-06 | Checklist de aceptación, rollback y evidencia post-despliegue |
| Documentación | DOC-01 | Docs alineadas con Express/Postgres/k3s |

### Issues abiertos al inicio

ARQ-05 (#6), ARQ-06 (#7), DB-01 (#8), DB-02 (#9), DB-03 (#10), DB-04 (#11), DB-05 (#12), DB-06 (#13), DB-07 (#14), DEV-01 (#15), DEV-02 (#16), DEV-03 (#17), DEV-04 (#18), DEV-05 (#19), DEV-06 (#20), DEV-07 (#21), DEV-08 (#22), DOC-01 (#48).

### Criterio de salida

- P0 y P1 cerrados o con decisión explícita.
- E2E del flujo postular → triar → solicitud → evaluación → cierre.
- Checklist de aceptación y evidencia de despliegue.
- Documentación reconciliada.
- Registro de sprint actualizado y changelog cerrado.

---

## Cómo se usa un sprint

1. **Planificación:** se asigna el milestone y se define el criterio de salida.
2. **Ejecución:** cada issue registra evidencia (código, PR, commit, documento o verificación).
3. **Cierre:** se actualiza el issue `[SPRINT-N]`, el `CHANGELOG.md` y el milestone.
4. **Arrastre:** lo no cerrado se mueve al sprint siguiente con su brecha explícita.

No se marca un issue como **Hecha** solo porque exista código: se exige merge, pruebas y evidencia. Los estados intermedios son **Validación**, **En revisión**, **En desarrollo**, **Lista para implementar** y **Pendiente**.
