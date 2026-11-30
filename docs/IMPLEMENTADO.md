# Registro de lo implementado

> **Estado:** Vigente
> **Tipo:** Registro
> **Dueño:** Equipo
> **Última revisión:** 2026-11-27
> **Implementado en:** código y migraciones del repositorio
> **Reemplaza / Reemplazado por:** —

---

## 1. Regla

**Si una feature está en este documento, no se vuelve a construir.** Se mantiene, se prueba o se mejora, pero no se rehace desde cero.

Si una feature no está aquí, puede estar en:
- [`docs/ESTADO.md`](ESTADO.md) (estado y pendientes).
- [`docs/archivo/`](archivo/README.md) (histórica).
- El historial de Git (documentos retirados).

---

## 2. Implementado

| Área | Feature | Estado | Evidencia | Documento |
|---|---|---|---|---|
| Captación | Formulario público con consentimiento y CV opcional | Implementado | `frontend/src/pages/PostularPage.tsx`, `backend/src/modules/postulaciones/`, migración `20261031150517_esquema_inicial.sql` | [README](../README.md) |
| Triaje | Bandeja, aceptar/rechazar y convertir a candidato/solicitud; filtro por cargo del catálogo, familia y palabras clave del CV; detalle de la persona; vínculo de aceptadas con su solicitud; marca de duplicados por correo y cargo | Implementado | `frontend/src/pages/PostulacionesPage.tsx`, `backend/src/modules/postulaciones/`, `backend/scripts/backfill-cv-texto.ts`, migración `20261128120000_postulacion_solicitud_backfill.sql`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Candidatos | Listado, búsqueda, alta y edición | Implementado | `frontend/src/pages/CandidatosPage.tsx`, `CandidatoFormPage.tsx`, `backend/src/modules/candidatos/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Solicitudes | Listado, creación, detalle, filtros por agenda/evaluación, vistas guardadas, asignación masiva con rotación, estados, historial con actor y confirmación; jefatura acotada a sus cargos | Implementado | `frontend/src/pages/SolicitudesPage.tsx`, `SolicitudNuevaPage.tsx`, `SolicitudDetallePage.tsx`, `backend/src/modules/solicitudes/`, `backend/src/modules/auditoria/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Evaluaciones | Registro de fecha, resultado, observaciones, scorecard por competencias y cierre al enviar el informe | Implementado | `frontend/src/components/EvaluacionSeccion.tsx`, `backend/src/modules/evaluaciones/`, migración `20261125120000_ats_basico.sql` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| ATS · cierre y resultados | Cierre con resultado `Contratado / Rechazado / Desistió / Cerrado`, motivo, actor, fecha y cierre masivo | Implementado | `backend/src/modules/solicitudes/`, `frontend/src/pages/SolicitudDetallePage.tsx`, `SolicitudesPage.tsx` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| ATS · filtros de vacante | Preguntas de preselección con respuesta esperada y knockout `cumple / no_cumple` | Implementado | `backend/src/modules/s1/`, `postulaciones/`, `PostularPage.tsx`, `RequisicionFormPage.tsx` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| ATS · origen y métricas | Fuente, campaña, time-to-hire, tiempo promedio de cierre, tiempo en etapa y estancadas | Implementado | `backend/src/modules/dashboard/`, `frontend/src/pages/InicioPage.tsx` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Comunicaciones | Plantillas de correo con variables y overrides en Postgres, mensaje libre al postulante y avisos internos | Implementado | `backend/src/modules/notificaciones/plantillas.*`, `SolicitudDetallePage.tsx` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Agenda · Google Calendar | Conexión por usuario desde Ajustes y evento del organizador separado del calendario de la entrevista; el candidato y el responsable reciben invitación .ics | Implementado | `frontend/src/api/googleCalendar.ts`, `frontend/src/pages/AjustesPage.tsx`, `frontend/src/pages/PlannerPage.tsx`, `backend/src/modules/m365/m365.service.ts`, migración `20261128121000_organizador_google_event.sql` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Planner | Tablero único de Microsoft Planner con tres etapas y detalle lateral | Implementado | `frontend/src/pages/PlannerPage.tsx`, `backend/src/modules/m365/m365.service.ts`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Documentos | Navegador de SharePoint y carga/consulta desde la ficha; carpeta pública por postulante con nombre + UUID; descarga autenticada por el backend; evaluador y jefatura solo en sus casos | Implementado | `frontend/src/pages/ArchivosPage.tsx`, `SolicitudDetallePage.tsx`, `backend/src/modules/m365/`, `documentos/`, migraciones `20261121120000` y `20261130120000` | [Documentos](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) |
| Microsoft 365 · integración | Workspace, Graph app-only, carpetas automáticas y tarjetas de Planner sin botones | Implementado | `backend/src/modules/m365/`, `frontend/src/pages/ArchivosPage.tsx`, migración `20261121120000` | [M365](producto-m365/PRODUCTO_M365.md) |
| Microsoft 365 · flujo | Tablero único de Planner, reunión de Teams con el usuario que mueve, transcripción e informe IA automático | Implementado (parcial) | `backend/src/modules/m365/m365.service.ts`, `m365.worker.ts`, `frontend/src/pages/PlannerPage.tsx` | [Motor IA](producto-m365/MOTOR_INFORME_IA.md) |
| Requisiciones | Catálogos, perfiles versionados, requisiciones con aprobación, envío propio de jefatura y publicación, portal de empleo con búsqueda y filtro por categoría, postulación por vacante, ubicación, modalidad, funciones, requisitos, beneficios y sueldo; perfiles administrados por admin y jefatura | Implementado | `backend/src/modules/s1/`, `frontend/src/pages/Requisiciones*`, `Empleos*`, `PerfilesPage.tsx`, migraciones `20261120140000` y `20261130120000` | [ESTADO](ESTADO.md) |
| API documentada | OpenAPI 3.0 con esquemas, ejemplos, errores y Swagger UI en `/api/docs`; JSON en `/api/openapi.json` | Implementado | `backend/src/openapi.ts`, `backend/src/docs.ts`, `backend/src/openapi.test.ts` | [API](../backend/README.md) |
| Expediente | Auditoría, timeline, vista consolidada, comunicaciones y portal tokenizado del candidato | Implementado (parcial) | `backend/src/modules/expediente/`, `auditoria/`, `portal/`, `frontend/src/pages/ExpedientePage.tsx`, `MiPostulacionPage.tsx`, migración `20261120160000` | [ESTADO](ESTADO.md) |
| Notificaciones | Cola en Postgres, Brevo y hooks en cada fase; avisos internos con campanita, correo configurable por usuario y mensaje libre al postulante | Implementado | `backend/src/modules/notificaciones/`, `backend/src/modules/avisos/`, `frontend/src/components/AvisosBell.tsx`, `frontend/src/pages/AjustesPage.tsx`, migración `20261127200150_avisos_internos.sql` | [ESTADO](ESTADO.md) |
| Dashboard | Panel operativo por rol: novedades de hoy, sin responsable, entrevistas, estancadas, agenda y cargos con postulaciones; sin totales acumulados | Implementado | `frontend/src/pages/InicioPage.tsx`, `backend/src/modules/dashboard/`, tests | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Estadísticas | Gráficos de volumen, embudo, familia, responsable, resultados, cargos y documentos | Implementado (sin tests dedicados) | `frontend/src/pages/EstadisticasPage.tsx`, `backend/src/modules/estadisticas/` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Asistente | Salmi público, general, con contexto y agente para admin, analista, evaluador y jefatura; lee el CV de postulaciones pendientes con `ver_postulacion`; herramientas filtradas por rol, propuestas Permitir/Denegar, auditoría, identidad y recordatorios | Implementado | `asistente/`, `backend/src/modules/asistente/`, `frontend/src/pages/AsistentePage.tsx`, 58 pruebas del pod; agente cubierto en backend | [Asistente](asistente/ARQUITECTURA.md) |
| Acceso | Sesión de validación por correo, roles y rutas protegidas | Implementado (parcial) | `frontend/src/context/SesionContext.tsx`, `backend/src/middleware/sesion.ts`, `backend/src/modules/auth/` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Despliegue | k3s, Zot, Jenkins, Cloudflare Tunnel, Traefik y Flux | Implementado | `k8s/`, `infra/`, `clusters/`, [K3S](despliegue/K3S.md) | [K3S](despliegue/K3S.md) |
| Datos de validación | Seed sintético de alta fidelidad, CV e informes reales en SharePoint y verificación automática | Implementado | `supabase/seed.sql`, `backend/scripts/cvs-demo.mjs`, `verificar-demo.mjs`, `simular-informe.mjs` | [Documentos](arquitectura/DOCUMENTOS_Y_SHAREPOINT.md) |
| Calidad | 102 archivos y 637 pruebas locales; cobertura de líneas 85,9% backend y 85,2% frontend; Jenkins construye y publica; docs:check | Implementado | `Jenkinsfile`, `frontend/src/**/*.test.tsx`, `backend/src/**/*.test.ts`, `asistente/src/*.test.ts`, [COBERTURA](entregas/COBERTURA.md) | [ESTADO](ESTADO.md) |
| Seguridad de borde | Rate limiting en login, endpoints públicos y asistente; CORS, Helmet, body limit y TLS validado | Implementado (parcial) | `backend/src/middleware/limitadores.ts`, `backend/src/app.ts`, `backend/src/db.ts` | [ARQUITECTURA](arquitectura/ARQUITECTURA.md) |
| Capacidad | Prueba real 2026-11-27: 100 lecturas, 100 mensajes simples y 40 agentes concurrentes sin errores | Verificado | resultados de carga en [ESTADO](ESTADO.md) | [ESTADO](ESTADO.md) |
| Documentación | Índice, arquitectura, API, operación y entregables | Implementado | `docs/`, `README.md`, `CHANGELOG.md` | [Índice](README.md) |

---

## 3. Parcial

| Área | Qué existe | Qué falta | Riesgo |
|---|---|---|---|
| Auth | Sesión por correo, rol en servidor | Contraseña, MFA, recuperación, SSO, sesión firmada | Suplantación por UUID |
| Rate limiting | Límites por IP/usuario en memoria | Store compartido entre réplicas y límites para redes corporativas | Cuotas inconsistentes al escalar |
| Workers | Cola de correo y outbox con bloqueo | Liderazgo único para Graph, transcripciones, informes IA y reconciliación | Trabajo duplicado con varias réplicas |
| Google Calendar | Conexión por navegador y evento del organizador | Refresh tokens cifrados y OAuth server-side | La conexión no sigue al usuario entre equipos |
| Observabilidad | Salud y logs | Métricas, trazas, alertas y costo LLM | Detección tardía de cuotas y errores |
| RLS | RLS habilitado en tablas | Políticas por usuario/asignación | Acceso privilegiado del backend |
| Storage | Documentos en SharePoint, metadatos en Postgres, 5 MB | Retención, auditoría de accesos, antivirus e importación delta | Dependencia de SharePoint |
| Auditoría | Tabla de eventos, timeline en expediente e historial por solicitud con actor | Accesos, descargas y export completo | Trazabilidad parcial |
| Notificaciones | Cola y envío HTTP con Brevo; plantillas editables; avisos internos con campanita y correo configurable | Entrantes (bandeja de respuesta) | Dependencia del proveedor |
| M365 | Carpetas automáticas, tablero de Planner, Teams, transcripción e informe IA | Validar con tenant real, SSO, plantillas/cell mapping e importación delta | Dependencia de Graph |
| S1 | Requisiciones, perfiles, portal, postulación y knockout | Adjuntos públicos y aprobación finanzas | Flujo base sin antivirus |
| S2 | Expediente, auditoría y portal del candidato | Retención, export completo y derechos resueltos | Token y permisos sensibles |
| E2E | Tests unitarios y de API | Flujo completo persistido | Regresiones en integración |

---

## 4. No implementado (hoja de ruta)

- Retención y anonimización.
- Batería de tests psicométricos y resultados.
- Informes PDF con dos versiones.
- Ofertas y onboarding.
- IA de resumen y borrador para el flujo general (M365 ya genera un informe asistido).
- M365 SSO, validación con tenant real, plantillas/cell mapping e importación delta.
- Observabilidad, retención, borrado y RLS por usuario/asignación.
- Rate limiting compartido y worker con liderazgo único.

Ver [`docs/ESTADO.md`](ESTADO.md) para el estado actual y los pendientes.

---

## 5. Cómo agregar una feature implementada

1. Verifica que el código esté mergeado y con tests.
2. Agrega una fila en la tabla “Implementado”.
3. Incluye evidencia: ruta de código, migración, test o PR.
4. Actualiza el estado del documento de feature.
5. Si la feature estaba en el roadmap, muévela a “Implementado”.
6. Ejecuta `pnpm docs:check`.

**No marques como implementado algo que solo está en una rama o en un mock.**
