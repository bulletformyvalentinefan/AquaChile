<p align="center">
  <img src="../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="140">
</p>

<h1 align="center">Documentación · AquaChile</h1>

<p align="center">
  Índice único de arquitectura, producto, operación, pruebas y entregables académicos.
</p>

---

## Cómo leer esta documentación

| Tipo | Uso |
|---|---|
| **Vigente** | Describe el código y la operación actual. Es la fuente de verdad. |
| **Académico** | Entregables del Parcial 2 (ERS, rúbrica, registro de aportes). Se conservan como evidencia. |
| **Hoja de ruta** | Diseño de la integración Microsoft 365. No está implementado. |
| **Histórico** | Decisiones o prototipos reemplazados. Se conservan solo para trazabilidad. |

Si un documento contradice el código, manda el código y se actualiza el documento. El estado funcional resumido está en el [README principal](../README.md) y en [SPRINTS.md](entregas/SPRINTS.md).

## Arquitectura y producto

| Documento | Tipo | Contenido |
|---|---|---|
| [ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) | Vigente | Capas, stack, modelo de datos, seguridad y límites del MVP desplegado. |
| [ALCANCE_MVP.md](arquitectura/ALCANCE_MVP.md) | Académico | Matriz de alcance y criterios verificables (ARQ-01). |
| [CONTEXTO.md](arquitectura/CONTEXTO.md) | Histórico | Contexto del negocio, dolor AS-IS y diseño de la Vía 2 M365. |
| [FLUJO.md](arquitectura/FLUJO.md) | Hoja de ruta | Flujo objetivo con Forms, SharePoint, Teams y Planner. |
| [DOCUMENTOS_Y_SHAREPOINT.md](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) | Hoja de ruta | Estado de CVs, documentos y plan de Storage/SharePoint. |

## Frontend

| Documento | Tipo | Contenido |
|---|---|---|
| [../frontend/README.md](../frontend/README.md) | Vigente | Estructura, rutas, desarrollo y pruebas del frontend. |
| [COBERTURA_TESTING.md](frontend/COBERTURA_TESTING.md) | Vigente | Alcance real de Vitest, comandos, mocks y CI. |
| [GUIA_TESTS.md](GUIA_TESTS.md) | Vigente | Convenciones para escribir pruebas por pantalla. |
| [ERS.md](frontend/ERS.md) | Académico | Especificación de requisitos del Parcial 2. |

## Backend y datos

| Documento | Tipo | Contenido |
|---|---|---|
| [../backend/README.md](../backend/README.md) | Vigente | Stack Express, estructura, variables, endpoints y pruebas. |
| [REQUERIMIENTOS_MVP.md](backend/REQUERIMIENTOS_MVP.md) | Histórico | Contrato y decisiones del MVP; conserva referencias a la API Go. |
| [../supabase/README.md](../supabase/README.md) | Vigente | Migraciones, seed, vínculo con Supabase y reglas de datos. |

## Asistente Salmi

| Documento | Tipo | Contenido |
|---|---|---|
| [ARQUITECTURA.md](asistente/ARQUITECTURA.md) | Vigente | Pod interno, endpoints, flujo y decisiones. |
| [POLITICA_DATOS.md](asistente/POLITICA_DATOS.md) | Vigente | Sanitización de PII, prompt injection y límites éticos. |
| [PROMPT.md](asistente/PROMPT.md) | Vigente | Prompts de referencia público e interno. |
| [MODELOS.md](asistente/MODELOS.md) | Vigente | OpenRouter, fallback nativo y costos. |

## Operación y despliegue

| Documento | Tipo | Contenido |
|---|---|---|
| [K3S.md](despliegue/K3S.md) | Vigente | Publicación en k3s, GHCR, Cloudflare Tunnel y Traefik. |
| [../clusters/k3s/README.md](../clusters/k3s/README.md) | Vigente | Bootstrap de Flux y actualización automática de imágenes. |
| [../k8s/asistente/README.md](../k8s/asistente/README.md) | Vigente | Manifiestos y secretos del pod de Salmi. |
| [../backend/certs/README.md](../backend/certs/README.md) | Vigente | Certificado TLS de Supabase. |

## Presentación por integrante

| Documento | Integrante | Enfoque |
|---|---|---|
| [VICENTE.md](presentacion/VICENTE.md) | Vicente Herrera | Líder Técnico · Arquitecto de Software y Cloud. |
| [NICOLAS.md](presentacion/NICOLAS.md) | Nicolás Irarrazabal | Desarrollador Backend · QA y Requisitos. |
| [JEREMY.md](presentacion/JEREMY.md) | Jeremy Ibáñez | DBA · Soporte Full-stack y Datos. |

Cada documento incluye guion de 10 minutos, código que debe mostrar, test en vivo asignado, flujo a validar y lo que todos deben saber.

## Informes individuales

| Documento | Integrante | Enfoque |
|---|---|---|
| [INFORME_VICENTE.md](informes/INFORME_VICENTE.md) | Vicente Herrera | Arquitectura, producto y despliegue. |
| [INFORME_NICOLAS.md](informes/INFORME_NICOLAS.md) | Nicolás Irarrazabal | Backend, validaciones y testing. |
| [INFORME_JEREMY.md](informes/INFORME_JEREMY.md) | Jeremy Ibáñez | Datos, persistencia y soporte full-stack. |

Informes de 3 páginas con portada, resumen ejecutivo, objetivos, rol, implementación, testing, resultados y conclusiones.

## Entregas y gobernanza

| Documento | Tipo | Contenido |
|---|---|---|
| [SPRINTS.md](entregas/SPRINTS.md) | Académico | Sprints, objetivos y brechas por periodo. |
| [REGISTRO_APORTES.md](entregas/REGISTRO_APORTES.md) | Académico | Aporte por persona con evidencia. |
| [REGLAS_DESARROLLO_ASISTIDO_IA.md](entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md) | Académico | Gobernanza del desarrollo asistido por IA. |
| [ACEPTACION_MVP.md](entregas/ACEPTACION_MVP.md) | Académico | Checklist de aceptación con datos ficticios. |
| [MANUAL_PRESENTACION.md](entregas/MANUAL_PRESENTACION.md) | Académico | Guion vigente de la presentación individual de 10 minutos. |
| [RUBRICA_PARCIAL2.md](entregas/RUBRICA_PARCIAL2.md) | Académico | Rúbrica oficial del Parcial 2. |

## Integración Microsoft 365 (hoja de ruta)

| Documento | Contenido |
|---|---|
| [PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) | Arquitectura del producto real con Graph, worker y costos. |
| [MOTOR_INFORME_IA.md](producto-m365/MOTOR_INFORME_IA.md) | Pipeline VTT → JSON → Excel y gobernanza de IA. |
| [M365_REFERENCIA_TECNICA.md](producto-m365/M365_REFERENCIA_TECNICA.md) | Restricciones verificadas de Graph, Planner, SharePoint y Excel. |
| [ACCESO_M365_AQUACHILE.md](producto-m365/ACCESO_M365_AQUACHILE.md) | Solicitud de acceso para TI/Seguridad y plan de piloto. |
| [CHECKLIST_ETAPA2.md](producto-m365/CHECKLIST_ETAPA2.md) | Bloqueantes históricos de la integración real. |

## Documentos retirados

| Documento | Motivo |
|---|---|
| `API/README.md` | Propuesta de API Go + Microsoft Graph reemplazada por la API Express y por la hoja de ruta de `producto-m365/`. |
| `docs/frontend/DEV_NICOLAS.md` | Avance histórico sobre la API Go y el prototipo, sin relación con el estado actual. |

Ambos siguen disponibles en el historial de Git. No se enlazan desde la documentación vigente.

## Mantenimiento

1. Un tema, un documento. Si un contenido ya vive en el README principal, se enlaza en vez de duplicarlo.
2. Los documentos nuevos se agregan a este índice con su tipo.
3. Los cambios de estado funcional se reflejan primero en `README.md` y `SPRINTS.md`.
4. No se incluyen credenciales, tokens, correos reales ni datos personales.
5. Las capturas y evidencias van en `docs/`, nunca en la raíz del repositorio.
