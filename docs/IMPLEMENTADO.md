# Registro de lo implementado

> **Estado:** Vigente
> **Tipo:** Registro
> **Dueño:** Equipo
> **Última revisión:** 2026-11-20
> **Implementado en:** código y migraciones del repositorio
> **Reemplaza / Reemplazado por:** —

---

## 1. Regla

**Si una feature está en este documento, no se vuelve a construir.** Se mantiene, se prueba o se mejora, pero no se rehace desde cero.

Si una feature no está aquí, puede estar en:
- [`docs/evolucion/11-ROADMAP.md`](evolucion/11-ROADMAP.md) (planificada).
- [`docs/evolucion/12-NO-CONSTRUIR.md`](evolucion/12-NO-CONSTRUIR.md) (fuera de alcance).
- [`docs/archivo/`](archivo/README.md) (histórica).

---

## 2. Implementado

| Área | Feature | Estado | Evidencia | Documento |
|---|---|---|---|---|
| Captación | Formulario público con consentimiento y CV opcional | Implementado | `frontend/src/pages/PostularPage.tsx`, `backend/src/modules/postulaciones/`, migración `20261031150517_esquema_inicial.sql` | [README](../README.md) |
| Triaje | Bandeja, aceptar/rechazar y convertir a candidato/solicitud | Implementado | `frontend/src/pages/PostulacionesPage.tsx`, `backend/src/modules/postulaciones/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Candidatos | Listado, búsqueda, alta y edición | Implementado | `frontend/src/pages/CandidatosPage.tsx`, `CandidatoFormPage.tsx`, `backend/src/modules/candidatos/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Solicitudes | Listado, creación, detalle, filtros, responsable y estados | Implementado | `frontend/src/pages/SolicitudesPage.tsx`, `SolicitudNuevaPage.tsx`, `SolicitudDetallePage.tsx`, `backend/src/modules/solicitudes/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Evaluaciones | Registro de fecha, resultado, observaciones y cierre automático | Implementado | `frontend/src/components/EvaluacionSeccion.tsx`, `backend/src/modules/evaluaciones/`, trigger `20261104150000_trigger_informe_enviado.sql` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Planner | Tablero de 4 etapas, arrastre, fecha de entrevista persistente | Implementado | `frontend/src/pages/PlannerPage.tsx`, migración `20261104120000_planner_documentos.sql`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Documentos | Carga a SharePoint, extracción de texto y descarga con sesión (3 tipos, 5 MB) | Implementado | `frontend/src/pages/ArchivosPage.tsx`, `backend/src/modules/documentos/`, migración `20261119140000_m365_documentos.sql` | [Documentos](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) |
| Microsoft 365 · integración | Workspace, Graph app-only, lectura de Planner/SharePoint/Teams y escritura con outbox/worker (carpeta, tarea y correo) | Implementado | `backend/src/modules/m365/`, `frontend/src/components/m365/`, migraciones `20261119120000`–`20261119150000` | [M365](producto-m365/PRODUCTO_M365.md) |
| Microsoft 365 · flujo | Reunión de Teams, transcripción VTT, informes Excel manuales y asistidos por IA, sync Planner/delta | Implementado (parcial) | `backend/src/modules/m365/m365.service.ts`, `m365.worker.ts`, `frontend/src/pages/SolicitudDetallePage.tsx`, migraciones `20261119160000`–`20261119170000` | [Motor IA](producto-m365/MOTOR_INFORME_IA.md) |
| Dashboard | 4 KPIs calculados en SQL | Implementado | `frontend/src/pages/InicioPage.tsx`, `backend/src/modules/dashboard/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Estadísticas | Gráficos de volumen, embudo, familia, responsable, resultados, cargos y documentos | Implementado (sin tests dedicados) | `frontend/src/pages/EstadisticasPage.tsx`, `backend/src/modules/estadisticas/` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Asistente | Salmi público, general y con contexto; guardrails, historial | Implementado | `asistente/`, `backend/src/modules/asistente/`, `frontend/src/components/asistente/`, 35 tests | [Asistente](asistente/ARQUITECTURA.md) |
| Acceso | Sesión demo por correo, roles y rutas protegidas | Implementado (parcial) | `frontend/src/context/SesionContext.tsx`, `backend/src/middleware/sesion.ts`, `backend/src/modules/auth/` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Despliegue | k3s, GHCR, Cloudflare Tunnel, Traefik y Flux | Implementado | `k8s/`, `clusters/`, `.github/`, [K3S](despliegue/K3S.md) | [K3S](despliegue/K3S.md) |
| Calidad | 50 archivos y 225 pruebas; CI por paquete | Implementado | `.github/workflows/`, `frontend/src/**/*.test.tsx`, `backend/src/**/*.test.ts`, `asistente/src/*.test.ts` | [COBERTURA](frontend/COBERTURA_TESTING.md) |
| Documentación | Índice, arquitectura, API, operación y entregables | Implementado | `docs/`, `README.md`, `CHANGELOG.md` | [Índice](README.md) |

---

## 3. Parcial

| Área | Qué existe | Qué falta | Riesgo |
|---|---|---|---|
| Auth | Sesión por correo, rol en servidor | Contraseña, MFA, recuperación, SSO | Suplantación por UUID |
| RLS | RLS habilitado en tablas | Políticas por usuario/asignación | Acceso privilegiado del backend |
| Storage | Documentos en SharePoint, metadatos en Postgres, 5 MB | Retención, auditoría de accesos, antivirus e importación delta | Dependencia de SharePoint |
| Auditoría | Logs de aplicación | Tabla de eventos, accesos, cambios | No se puede demostrar quién hizo qué |
| Notificaciones | — | Correo/WhatsApp, plantillas, recordatorios | Dependencia de correo manual |
| M365 | Lectura de Planner/SharePoint/Teams, escritura con outbox/worker, reunión de Teams, transcripción VTT e informes Excel (manual e IA) | Validar con tenant real, SSO, plantillas/cell mapping e importación delta a Postgres | Escritura y sync parciales |
| E2E | Tests unitarios y de API | Flujo completo persistido | Regresiones en integración |

---

## 4. No implementado (hoja de ruta)

- Requisiciones y aprobación.
- Perfil de cargo versionado.
- Portal de empleo y portal del candidato.
- Batería de tests y resultados.
- Entrevistas con kit y scorecard.
- Informes con dos versiones y PDF.
- Comunicaciones transaccionales.
- Auditoría y retención.
- Dashboard con time-to-hire y SLA.
- IA de resumen y borrador para el flujo general (M365 ya genera un informe asistido).
- M365 SSO, validación con tenant real, plantillas/cell mapping e importación delta.

Ver [`docs/evolucion/02-FEATURES.md`](evolucion/02-FEATURES.md) y [`docs/evolucion/11-ROADMAP.md`](evolucion/11-ROADMAP.md).

---

## 5. Cómo agregar una feature implementada

1. Verifica que el código esté mergeado y con tests.
2. Agrega una fila en la tabla “Implementado”.
3. Incluye evidencia: ruta de código, migración, test o PR.
4. Actualiza el estado del documento de feature.
5. Si la feature estaba en el roadmap, muévela a “Implementado”.
6. Ejecuta `pnpm docs:check`.

**No marques como implementado algo que solo está en una rama o en un mock.**
