<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Documentación · AquaChile</h1>

<p align="center">
  Índice único de arquitectura, producto, evolución, operación, pruebas y entregables académicos.
</p>

> **Fase actual:** 2 · Especificación de evolución (2026-11-23) · M365 Fases 1–3 implementadas · [Panel de estado](ESTADO.md) · [Qué está implementado](IMPLEMENTADO.md)

---

## Panel rápido

| Documento | Para qué |
|---|---|
| [ESTADO.md](ESTADO.md) | Fase actual, resumen de estados y qué revisar |
| [IMPLEMENTADO.md](IMPLEMENTADO.md) | Qué ya está construido y no se debe rehacer |
| [_meta/GUIA_DOCUMENTACION.md](_meta/GUIA_DOCUMENTACION.md) | Reglas, estados, dueños, ciclo de vida y mantenimiento |
| [_meta/PLANTILLA.md](_meta/PLANTILLA.md) | Plantilla para documentos nuevos |
| [archivo/README.md](archivo/README.md) | Documentos históricos y archivados |

---

## Cómo leer esta documentación

| Tipo | Uso |
|---|---|
| **Índice / Panel** | Navegar y ver estado |
| **Explicación** | Entender arquitectura, producto o contexto |
| **Referencia** | Consultar datos exactos: API, tablas, stack |
| **Guía** | Ejecutar una tarea paso a paso |
| **Decisión** | Registrar una decisión y sus consecuencias |
| **Evidencia** | Respaldar una entrega académica |
| **Registro** | Historial de cambios y avances |

| Estado | Significado |
|---|---|
| **Vigente** | Describe el código o la operación actual |
| **Implementado** | La feature ya está construida; no se rehace |
| **En progreso** | Se está construyendo ahora |
| **Hoja de ruta** | Está diseñado, no implementado |
| **Académico** | Entregable de evaluación; no es verdad del producto |
| **Histórico** | Reemplazado o superado |
| **Archivado** | Movido a `docs/archivo/` |

**Regla:** si un documento contradice el código, manda el código y se actualiza el documento. El estado funcional resumido está en el [README principal](../README.md), en [ESTADO.md](ESTADO.md) y en [IMPLEMENTADO.md](IMPLEMENTADO.md).

---

## 1. Paneles y guías

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [README.md](README.md) | Índice | Vigente | Equipo | 2026-11-20 | Este mapa |
| [ESTADO.md](ESTADO.md) | Panel | Vigente | Equipo | 2026-11-20 | Fase, resumen y revisión |
| [IMPLEMENTADO.md](IMPLEMENTADO.md) | Registro | Vigente | Equipo | 2026-11-20 | Qué está construido |
| [_meta/GUIA_DOCUMENTACION.md](_meta/GUIA_DOCUMENTACION.md) | Guía | Vigente | Equipo | 2026-11-10 | Reglas y ciclo de vida |
| [_meta/PLANTILLA.md](_meta/PLANTILLA.md) | Plantilla | Vigente | Equipo | 2026-11-10 | Base para documentos nuevos |

---

## 2. Arquitectura y contexto

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) | Explicación | Vigente | Vicente | 2026-11-20 | Capas, stack, modelo, seguridad y límites |
| [ALCANCE_MVP.md](arquitectura/ALCANCE_MVP.md) | Evidencia | Académico | Equipo | 2026-10-16 | Matriz de alcance ARQ-01 |
| [FLUJO.md](arquitectura/FLUJO.md) | Explicación | Hoja de ruta | Vicente | 2026-11-20 | Flujo objetivo con M365 |
| [DOCUMENTOS_Y_SHAREPOINT.md](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) | Explicación | Vigente | Jeremy | 2026-11-20 | Documentos en SharePoint y metadatos |

---

## 3. Producto y evolución

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [PLAN_PRODUCTO_PROFESIONAL.md](producto/PLAN_PRODUCTO_PROFESIONAL.md) | Explicación | Hoja de ruta | Vicente | 2026-11-10 | Tesis, mercado, módulos y roadmap largo |
| [evolucion/README.md](evolucion/README.md) | Índice | Hoja de ruta | Equipo | 2026-11-10 | Índice de la siguiente versión |
| [evolucion/01-ALCANCE.md](evolucion/01-ALCANCE.md) | Explicación | Hoja de ruta | Equipo | 2026-11-10 | Qué se mantiene, recorta y agrega |
| [evolucion/02-FEATURES.md](evolucion/02-FEATURES.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | Catálogo F01–F20 |
| [evolucion/03-PANTALLAS.md](evolucion/03-PANTALLAS.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | Rutas, pantallas y wireframes |
| [evolucion/04-ROLES.md](evolucion/04-ROLES.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | Roles y matriz de permisos |
| [evolucion/05-FLUJO.md](evolucion/05-FLUJO.md) | Explicación | Hoja de ruta | Equipo | 2026-11-10 | Flujo, estados y SLA |
| [evolucion/06-PORTAL_PUBLICO.md](evolucion/06-PORTAL_PUBLICO.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | Portal de empleo y candidato |
| [evolucion/07-DASHBOARD.md](evolucion/07-DASHBOARD.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | KPIs, alertas y analítica |
| [evolucion/08-DATOS.md](evolucion/08-DATOS.md) | Referencia | Hoja de ruta | Equipo | 2026-11-10 | Tablas, migraciones y retención |
| [evolucion/09-M365.md](evolucion/09-M365.md) | Explicación | Implementado (parcial) | Equipo | 2026-11-20 | Qué aplica de `producto-m365` |
| [evolucion/10-IA.md](evolucion/10-IA.md) | Explicación | Hoja de ruta | Equipo | 2026-11-10 | Casos de uso y guardrails |
| [evolucion/11-ROADMAP.md](evolucion/11-ROADMAP.md) | Registro | Hoja de ruta | Equipo | 2026-11-10 | Slices S0–S6 |
| [evolucion/12-NO-CONSTRUIR.md](evolucion/12-NO-CONSTRUIR.md) | Decisión | Hoja de ruta | Equipo | 2026-11-10 | Fuera de alcance |
| [evolucion/13-DECISIONES.md](evolucion/13-DECISIONES.md) | Decisión | Hoja de ruta | Equipo | 2026-11-10 | Decisiones abiertas |

---

## 4. Frontend, backend y datos

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [../frontend/README.md](../frontend/README.md) | Referencia | Vigente | Nicolás | 2026-11-20 | Estructura, rutas y pruebas del frontend |
| [frontend/COBERTURA_TESTING.md](frontend/COBERTURA_TESTING.md) | Referencia | Vigente | Nicolás | 2026-11-20 | Alcance de Vitest, mocks y CI |
| [GUIA_TESTS.md](GUIA_TESTS.md) | Guía | Vigente | Nicolás | 2026-11-05 | Cómo escribir pruebas |
| [frontend/ERS.md](frontend/ERS.md) | Evidencia | Académico | Equipo | 2026-10-16 | Especificación de requisitos del Parcial 2 |
| [../backend/README.md](../backend/README.md) | Referencia | Vigente | Nicolás | 2026-11-20 | Stack Express, endpoints y pruebas |
| [../supabase/README.md](../supabase/README.md) | Referencia | Vigente | Jeremy | 2026-11-20 | Migraciones, seed y reglas de datos |

---

## 5. Asistente Salmi

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [asistente/ARQUITECTURA.md](asistente/ARQUITECTURA.md) | Explicación | Vigente | Vicente | 2026-11-05 | Pod interno, endpoints y flujo |
| [asistente/UI.md](asistente/UI.md) | Referencia | Vigente | Vicente | 2026-11-23 | Interacción, componentes y estados del asistente |
| [asistente/POLITICA_DATOS.md](asistente/POLITICA_DATOS.md) | Referencia | Vigente | Vicente | 2026-11-05 | PII, prompt injection y límites |
| [asistente/PROMPT.md](asistente/PROMPT.md) | Referencia | Vigente | Vicente | 2026-11-05 | Prompts de referencia |
| [asistente/MODELOS.md](asistente/MODELOS.md) | Referencia | Vigente | Vicente | 2026-11-05 | Modelos, fallback y costos |

---

## 6. Operación y despliegue

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [despliegue/K3S.md](despliegue/K3S.md) | Guía | Vigente | Vicente | 2026-11-23 | k3s, GHCR, Cloudflare y Flux |
| [../clusters/k3s/README.md](../clusters/k3s/README.md) | Guía | Vigente | Vicente | 2026-11-05 | Bootstrap de Flux |
| [../k8s/asistente/README.md](../k8s/asistente/README.md) | Guía | Vigente | Vicente | 2026-11-23 | Manifiestos y secretos de Salmi |
| [../backend/certs/README.md](../backend/certs/README.md) | Guía | Vigente | Nicolás | 2026-11-05 | TLS de Supabase |

---

## 7. Entregas y evidencia académica

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [entregas/SPRINTS.md](entregas/SPRINTS.md) | Registro | Vigente | Equipo | 2026-11-10 | Sprints, objetivos y brechas |
| [entregas/ACEPTACION_MVP.md](entregas/ACEPTACION_MVP.md) | Evidencia | Académico | Equipo | 2026-11-05 | Checklist de aceptación |
| [entregas/REGISTRO_APORTES.md](entregas/REGISTRO_APORTES.md) | Evidencia | Académico | Equipo | 2026-11-05 | Aporte por persona |
| [entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md](entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md) | Guía | Académico | Equipo | 2026-09-29 | Gobernanza del desarrollo con IA |
| [entregas/MANUAL_PRESENTACION.md](entregas/MANUAL_PRESENTACION.md) | Evidencia | Académico | Equipo | 2026-11-05 | Guion de presentación |
| [entregas/RUBRICA_PARCIAL2.md](entregas/RUBRICA_PARCIAL2.md) | Evidencia | Académico | Equipo | 2026-11-05 | Rúbrica oficial |
| [presentacion/VICENTE.md](presentacion/VICENTE.md) | Evidencia | Académico | Vicente | 2026-11-05 | Guía de defensa |
| [presentacion/NICOLAS.md](presentacion/NICOLAS.md) | Evidencia | Académico | Nicolás | 2026-11-05 | Guía de defensa |
| [presentacion/JEREMY.md](presentacion/JEREMY.md) | Evidencia | Académico | Jeremy | 2026-11-05 | Guía de defensa |
| [informes/INFORME_VICENTE.md](informes/INFORME_VICENTE.md) | Evidencia | Académico | Vicente | 2026-11-05 | Informe individual |
| [informes/INFORME_NICOLAS.md](informes/INFORME_NICOLAS.md) | Evidencia | Académico | Nicolás | 2026-11-05 | Informe individual |
| [informes/INFORME_JEREMY.md](informes/INFORME_JEREMY.md) | Evidencia | Académico | Jeremy | 2026-11-05 | Informe individual |

---

## 8. Referencia de mercado

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [estudio-mercado.md](estudio-mercado.md) | Referencia | Histórico | Equipo | 2026-11-01 | Competencia estudiantil y reglas de dominio |

---

## 9. Integración Microsoft 365

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [producto-m365/PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) | Explicación | Vigente | Vicente | 2026-11-20 | Arquitectura Graph, worker y costos; §22 estado implementado |
| [producto-m365/MOTOR_INFORME_IA.md](producto-m365/MOTOR_INFORME_IA.md) | Explicación | Implementado (parcial) | Vicente | 2026-11-20 | Pipeline VTT → JSON → Excel; límites de la implementación |
| [producto-m365/M365_REFERENCIA_TECNICA.md](producto-m365/M365_REFERENCIA_TECNICA.md) | Referencia | Vigente | Vicente | 2026-11-20 | Restricciones de Graph |
| [producto-m365/ACCESO_M365_AQUACHILE.md](producto-m365/ACCESO_M365_AQUACHILE.md) | Guía | Hoja de ruta | Vicente | 2026-10-26 | Solicitud de accesos |
| [producto-m365/CHECKLIST_ETAPA2.md](producto-m365/CHECKLIST_ETAPA2.md) | Guía | Hoja de ruta | Vicente | 2026-10-26 | Bloqueantes de plantillas y cell mapping |

---

## 10. Histórico y archivo

| Documento | Tipo | Estado | Dueño | Revisado | Contenido |
|---|---|---|---|---|---|
| [archivo/README.md](archivo/README.md) | Índice | Histórico | Equipo | 2026-11-10 | Índice de documentos archivados |
| [archivo/CONTEXTO.md](archivo/CONTEXTO.md) | Explicación | Archivado | Equipo | 2026-10-26 | Contexto AS-IS y Vía 2 M365 |
| [archivo/REQUERIMIENTOS_MVP.md](archivo/REQUERIMIENTOS_MVP.md) | Referencia | Archivado | Nicolás | 2026-10-26 | Contrato de la API Go |

---

## 11. Documentos retirados

| Documento | Motivo |
|---|---|
| `API/README.md` | Propuesta de API Go + Microsoft Graph reemplazada por Express y por `producto-m365/`. |
| `docs/frontend/DEV_NICOLAS.md` | Avance histórico sobre la API Go, sin relación con el código actual. |

Ambos siguen disponibles en el historial de Git. No se enlazan desde la documentación vigente.

---

## 12. Mantenimiento

1. **Un tema, un documento.** Si ya existe, se enlaza; no se duplica.
2. **Todo documento nuevo se agrega a este índice** con tipo, estado, dueño y fecha.
3. **Si una feature se implementa,** se registra en [IMPLEMENTADO.md](IMPLEMENTADO.md) y se actualiza su documento.
4. **Si un documento queda obsoleto,** se mueve a `docs/archivo/` y se actualiza este índice.
5. **Si cambia el estado funcional,** se actualiza [ESTADO.md](ESTADO.md) y el [README principal](../README.md).
6. **No se incluyen credenciales, tokens, correos reales ni datos personales.**
7. **Revisión trimestral:** los documentos vigentes se revisan cada 90 días; los de hoja de ruta, cada 30.
8. **Chequeo automático:** `pnpm docs:check` verifica enlaces y que todos los docs estén en el índice.

Ver la guía completa en [`_meta/GUIA_DOCUMENTACION.md`](_meta/GUIA_DOCUMENTACION.md).
