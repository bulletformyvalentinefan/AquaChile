# Estado de la documentación

> **Estado:** Vigente
> **Tipo:** Panel
> **Dueño:** Equipo
> **Última revisión:** 2026-11-23
> **Implementado en:** —
> **Reemplaza / Reemplazado por:** —

---

## 1. Fase actual

> **Fase 2 · Especificación de evolución** (2026-11-10) · **M365 Fases 1–3 implementadas** (2026-11-19)

La documentación de la siguiente versión está especificada. La integración Microsoft 365 ya cubre lectura, escritura, reuniones, transcripciones e informes Excel; S1 y S2 tienen su primera vertical implementada. El siguiente paso es **cerrar S0** (auth real y E2E) y avanzar en **S3**.

| Fase | Estado | Qué incluye |
|---|---|---|
| **0 · Fundación documental** | Completada | README, arquitectura, API, testing, despliegue y entregables |
| **1 · Producto y mercado** | Completada | Estudio de mercado, plan profesional y tesis de producto |
| **2 · Especificación de evolución** | **Actual** | Features, pantallas, roles, flujo, datos, M365, IA y roadmap |
| **3 · Implementación S0** | Parcial | Auth demo, auditoría base, expediente y seed; faltan auth real y E2E |
| **4 · Implementación S1–S3** | Parcial | S1 y S2 iniciales implementadas; S3 pendiente |
| **5 · Piloto y operación** | Futura | SSO, validación con tenant, datos reales, soporte y métricas |

**Qué significa estar en Fase 2:** los documentos de `docs/evolucion/` son la especificación del producto. M365, S1 y S2 tienen implementación inicial; el resto de `docs/evolucion/` sigue como especificación. No se debe presentar como hecho lo que está en hoja de ruta. Ver [`IMPLEMENTADO.md`](IMPLEMENTADO.md).

---

## 2. Resumen

| Estado | Entradas | Qué son |
|---|---:|---|
| **Vigente** | 24 | Documentos que describen el código u operación actual |
| **Implementado** | 15 áreas | Features construidas, registradas en [`IMPLEMENTADO.md`](IMPLEMENTADO.md) |
| **Implementado (parcial)** | 2 | Documentos que describen una feature parcial |
| **En progreso** | 0 | No hay documentos en construcción |
| **Hoja de ruta** | 17 | Diseño de la siguiente versión |
| **Académico** | 13 | Entregables de evaluación |
| **Histórico** | 2 | Referencia o contexto superado |
| **Archivado** | 2 | Movidos a `docs/archivo/` |

**Total de entradas de documentación:** 60 (incluye READMEs de código y paneles).

> Los conteos se actualizan a mano al cambiar el índice. Si agregas o archivas un documento, actualiza esta tabla y `docs/README.md`.

---

## 3. Lo que ya está implementado

| Área | Estado | Evidencia |
|---|---|---|
| Postulación pública | Implementado | `PostularPage`, módulo `postulaciones` |
| Triaje | Implementado | `PostulacionesPage`, módulo `postulaciones` |
| Candidatos | Implementado | `CandidatosPage`, `CandidatoFormPage` |
| Solicitudes | Implementado | `SolicitudesPage`, `SolicitudNuevaPage`, `SolicitudDetallePage` |
| Evaluaciones | Implementado | `EvaluacionSeccion`, módulo `evaluaciones`, trigger |
| Planner | Implementado | `PlannerPage`, migración de Planner |
| Documentos | Implementado | `ArchivosPage`, módulo `documentos` |
| Dashboard | Implementado | `InicioPage`, módulo `dashboard` |
| Estadísticas | Implementado | `EstadisticasPage`, módulo `estadisticas` |
| Salmi | Implementado | `asistente/`, widget y backend |
| Roles y sesión demo | Implementado (parcial) | `SesionContext`, middleware de sesión |
| Despliegue k3s | Implementado | `k8s/`, `clusters/`, CI |
| Microsoft 365 | Implementado (parcial) | `backend/src/modules/m365/`, `frontend/src/components/m365/`, migraciones `20261119120000`–`20261119170000` |
| S1 Reclutamiento | Implementado (parcial) | `backend/src/modules/s1/`, `frontend/src/pages/Requisiciones*`, `Empleos*` |
| S2 Expediente | Implementado (parcial) | `backend/src/modules/expediente/`, `auditoria/`, `portal/`, `frontend/src/pages/ExpedientePage.tsx` |
| Notificaciones | Implementado | `backend/src/modules/notificaciones/`, migración `20261120120000` |
| Testing | Implementado | 76 archivos, 404 pruebas |
| Documentación | Implementado | Este índice y guías |

**Parcial:** auth real, RLS, retención de documentos, auditoría de accesos, notificaciones entrantes, M365 (validación con tenant real, SSO, plantillas/cell mapping e importación delta), S1 (adjuntos públicos, knockout y aprobación finanzas) y S2 (retención, export y derechos resueltos).
**No implementado:** batería de tests psicométricos, entrevistas con scorecard, informes PDF con dos versiones, retención, dashboard con SLA e IA de resumen general.

Ver [`IMPLEMENTADO.md`](IMPLEMENTADO.md) para el detalle y la evidencia.

---

## 4. Qué sigue

| Prioridad | Documento | Acción |
|---|---|---|
| 1 | [`evolucion/13-DECISIONES.md`](evolucion/13-DECISIONES.md) | Cerrar D01, D03, D12, D19 y D20 |
| 2 | [`evolucion/11-ROADMAP.md`](evolucion/11-ROADMAP.md) | Convertir S0 en issues |
| 3 | [`IMPLEMENTADO.md`](IMPLEMENTADO.md) | Mantener al día al cerrar S0 |
| 4 | [`README.md`](../README.md) | Actualizar la fase cuando cambie |

---

## 5. Documentos que necesitan revisión

| Documento | Estado | Revisado | Cuándo revisar |
|---|---|---|---|
| [`arquitectura/ALCANCE_MVP.md`](arquitectura/ALCANCE_MVP.md) | Académico | 2026-10-16 | No se revisa; es evidencia |
| [`frontend/ERS.md`](frontend/ERS.md) | Académico | 2026-10-16 | No se revisa; es evidencia |
| [`estudio-mercado.md`](estudio-mercado.md) | Histórico | 2026-11-01 | Solo si se actualiza el mercado |
| [`arquitectura/FLUJO.md`](arquitectura/FLUJO.md) | Hoja de ruta | 2026-11-05 | Solo si cambia el flujo objetivo; la implementación vigente está en ARQUITECTURA |
| [`arquitectura/DOCUMENTOS_Y_SHAREPOINT.md`](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) | Vigente | 2026-11-21 | Si cambia el storage o la retención |
| [`producto-m365/*`](producto-m365/PRODUCTO_M365.md) | Vigente | 2026-11-21 | Si cambian permisos, plantillas o sync |
| [`asistente/*`](asistente/ARQUITECTURA.md) | Vigente | 2026-11-05 | Si cambian modelos o guardrails |

**Regla:** un documento vigente se revisa cada 90 días; uno de hoja de ruta, cada 30 días mientras esté activo.

---

## 6. Historial de fases

| Fecha | Fase | Cambio |
|---|---|---|
| 2026-11-05 | 0 · Fundación documental | README, arquitectura, API, testing y despliegue alineados |
| 2026-11-10 | 1 · Producto y mercado | Estudio de mercado y plan profesional |
| 2026-11-10 | 2 · Especificación de evolución | Features, pantallas, roles, datos, M365, IA y roadmap |
| 2026-11-19 | M365 Fase 1 | Lectura de Planner, SharePoint y Teams en Express |
| 2026-11-19 | M365 Fases 2–3 | Escritura con outbox/worker, Teams, transcripción, informes Excel e IA |
| 2026-11-21 | Reconciliación documental | README, estado, implementado y referencias alineados con el código |
| 2026-11-21 | S1/S2 inicial | Requisiciones, perfiles, portal, expediente, auditoría y notificaciones |
| 2026-11-21 | SharePoint/Planner únicos | Archivos y Planner leen Graph; carpetas y tarjetas automáticas |
| 2026-11-23 | Agente Salmi | OpenCode Go, agente con herramientas y confirmación; conteos de pruebas al día |
| — | 3 · Implementación S0 | Parcial: faltan auth real y E2E |

---

## 7. Cómo actualizar este panel

1. Cambia el estado de un documento en `docs/README.md`.
2. Actualiza los conteos de la sección 2.
3. Si una feature se implementa, agrégala a `docs/IMPLEMENTADO.md`.
4. Si un documento se archiva, muévelo a `docs/archivo/` y actualiza el índice.
5. Actualiza la fase en este panel y en el `README.md` principal.
6. Ejecuta `pnpm docs:check`.

Ver la guía completa en [`_meta/GUIA_DOCUMENTACION.md`](_meta/GUIA_DOCUMENTACION.md).
