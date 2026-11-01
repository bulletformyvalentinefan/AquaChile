# Documentación AquaChile — Índice

> Reorganizada en 5 carpetas (2026-10-27). Actualizada al 2026-11-01. Si agregas un documento, colócalo en la carpeta que le corresponda y enlázalo desde aquí.
>
> **Documentos históricos:** `ERS.md`, `REQUERIMIENTOS_MVP.md`, `DEV_NICOLAS.md` y `MANUAL_PRESENTACION.md` conservan el contexto académico y la API Go. La implementación vigente es Express + PostgreSQL/Supabase + k3s; el estado real está en [`SPRINTS.md`](entregas/SPRINTS.md) y [`REGISTRO_APORTES.md`](entregas/REGISTRO_APORTES.md).

## `arquitectura/` — decisiones, alcance y flujos

| Documento | Qué contiene |
|---|---|
| [ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) | Capas, modelo, roles y separación MVP académico / Vía 2 M365 |
| [ALCANCE_MVP.md](arquitectura/ALCANCE_MVP.md) | Matriz de alcance funcional ARQ-01 (qué debe funcionar y con qué criterio) |
| [CONTEXTO.md](arquitectura/CONTEXTO.md) | Contexto del negocio, dolor AS-IS, arquitectura híbrida y bloqueantes |
| [FLUJO.md](arquitectura/FLUJO.md) | Flujo de negocio de punta a punta (Forms → carpeta → entrevista → informe → correo) |
| [DOCUMENTOS_Y_SHAREPOINT.md](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) | Estado y plan de CVs, documentos, Storage y SharePoint/Graph |

## `backend/` — API Express, modelo de datos y contratos

| Documento | Qué contiene |
|---|---|
| [REQUERIMIENTOS_MVP.md](backend/REQUERIMIENTOS_MVP.md) | Contrato histórico/propuesto de APIs, modelo, roles, seguridad y storage; incluye el estado real al 2026-11-01 |

> El esquema y las migraciones de la base viven en [`supabase/`](../supabase/README.md).

## `frontend/` — especificación, pruebas y avances

| Documento | Qué contiene |
|---|---|
| [ERS.md](frontend/ERS.md) | Especificación de requisitos de software v2.0 (entregable obligatorio) |
| [COBERTURA_TESTING.md](frontend/COBERTURA_TESTING.md) | Alcance de pruebas Vitest de frontend y backend, comandos y CI (entregable obligatorio) |
| [DEV_NICOLAS.md](frontend/DEV_NICOLAS.md) | Avance histórico de Nicolás sobre la API Go y el prototipo (no vigente) |

## `asistente/` — Salmi, asistente IA con guardrails

| Documento | Qué contiene |
|---|---|
| [ARQUITECTURA.md](asistente/ARQUITECTURA.md) | Pod, endpoints, flujos y decisiones del asistente |
| [POLITICA_DATOS.md](asistente/POLITICA_DATOS.md) | Sanitización de PII, prompt injection y límites éticos |
| [PROMPT.md](asistente/PROMPT.md) | System prompts público e interno |
| [MODELOS.md](asistente/MODELOS.md) | OpenRouter free, fallback nativo y costos |

## `producto-m365/` — integración con Microsoft 365 (etapa de producto real)

| Documento | Qué contiene |
|---|---|
| [PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) | Arquitectura del producto: Postgres + Microsoft Graph + worker de sync, costos y fases |
| [MOTOR_INFORME_IA.md](producto-m365/MOTOR_INFORME_IA.md) | Flujo de llamadas: asistente pre-entrevista (CV + pauta), pipeline VTT → JSON → Excel, modelos gratuitos, trial Premium y gobernanza IA |
| [M365_REFERENCIA_TECNICA.md](producto-m365/M365_REFERENCIA_TECNICA.md) | Restricciones verificadas de Graph/Planner/SharePoint/Teams/Excel/Supabase con fuentes |
| [ACCESO_M365_AQUACHILE.md](producto-m365/ACCESO_M365_AQUACHILE.md) | Solicitud de acceso para TI/Seguridad: permisos, recursos y plan de piloto |
| [CHECKLIST_ETAPA2.md](producto-m365/CHECKLIST_ETAPA2.md) | Bloqueantes históricos de la Vía 2 (plantillas, cell_mapping, tenant) |

## `entregas/` — gobernanza, presentación y registro

| Documento | Qué contiene |
|---|---|
| [SPRINTS.md](entregas/SPRINTS.md) | Sprints, fechas, objetivos, criterios de salida y arrastre |
| [REGISTRO_APORTES.md](entregas/REGISTRO_APORTES.md) | Aporte por persona, commits vigentes vs históricos y evidencia |
| [REGLAS_DESARROLLO_ASISTIDO_IA.md](entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md) | Gobernanza de código con IA (roles, prohibiciones, revisión) |
| [MANUAL_PRESENTACION.md](entregas/MANUAL_PRESENTACION.md) | Guion histórico del Parcial 2 (la demo vigente usa otras rutas) |
| [RUBRICA_PARCIAL2.md](entregas/RUBRICA_PARCIAL2.md) | Rúbrica del parcial 2 y trazabilidad |

## Registro de cambios

| Documento | Qué contiene |
|---|---|
| [CHANGELOG.md](../CHANGELOG.md) | Cambios por sprint: Added, Changed, Fixed, Security, Infrastructure y aportes |
