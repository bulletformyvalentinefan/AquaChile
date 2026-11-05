# ERS — Especificación de Requisitos del Software
## AquaChile · Reclutamiento y Selección — Módulo de Evaluación Psicolaboral (MVP frontend)
### DSY1104 Desarrollo Fullstack II — Evaluación Parcial 2

Versión: 2.0 (última versión, entrega Parcial 2).
Fecha: 29-09-2026.
Equipo: Vicente Herrera (Líder Técnico de Proyecto), Nicolás (Analista Programador), Jeremy (Administrador de Base de Datos).
Alcance de esta versión: frontend MVP con datos simulados. Sin integración real a M365/Graph en esta etapa.
Documentos relacionados: `docs/arquitectura/CONTEXTO.md`, `docs/arquitectura/ARQUITECTURA.md`, `docs/arquitectura/FLUJO.md`, `docs/frontend/COBERTURA_TESTING.md`, `docs/entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md`.

> **Nota 2026-11-05:** este es el documento académico original del Parcial 2 (datos simulados). La implementación vigente es **Express + React + PostgreSQL/Supabase + k3s**. Rutas reales: `/`, `/postular`, `/login`, `/panel`, `/candidatos`, `/candidatos/nuevo`, `/candidatos/:id`, `/solicitudes`, `/solicitudes/nueva`, `/solicitudes/:id`, `/postulaciones`, `/planner`, `/archivos`, `/archivos/:solicitudId` y `/asistente`. Las rutas `/bandeja`, `/triaje`, `/metricas` y `/admin` son **hoja de ruta**, no implementadas. El estado real está en [`docs/entregas/SPRINTS.md`](../entregas/SPRINTS.md) y [`docs/frontend/COBERTURA_TESTING.md`](COBERTURA_TESTING.md).

---

## 1. Propósito y alcance

### 1.1 Propósito
Centralizar la etapa psicolaboral de Reclutamiento y Selección de AquaChile en una aplicación web que elimine la operación manual dispersa entre Forms, Excel de control (19 columnas), Planner (4 etapas), correo, Teams y archivos en SharePoint, manteniendo a la empresa dentro de M365 y con supervisión humana obligatoria.

### 1.2 Alcance del Parcial 2 (lo evaluado)
1. Portal público de postulación (`/postular`): cualquier persona puede enviar su postulación. No requiere autenticación. Protegido contra abuso y con retención por TTL.
2. Triaje interno: el Analista acepta o rechaza cada postulación pública. Solo lo aceptado se convierte en solicitud de evaluación.
3. Solicitud de evaluación (12 campos exactos del caso): registro, edición, filtros, paginación.
4. Seguimiento: Planner de 4 estados (Evaluación Recibida, Entrevista Agendada, Entrevista Realizada, Informe enviado), archivos por analista/mes/candidato, detalle con informe de selección (escala 1-5 + evidencia).
5. Métricas réplica PowerBI con datos simulados (755 evaluados, timing promedio 2 días).
6. Proceso de testeo unitario frontend con Vitest: pruebas de componentes, mocks, análisis de resultados y cobertura.

### 1.3 Fuera de alcance en Parcial 2 (fase final, 1 mes)
Integración real a Graph/SharePoint/Planner/Exchange, Copilot Studio, LLM de inyección a celdas Excel, autenticación Entra ID, RLS productiva, captcha de pago, antivirus de archivos. Todo queda diseñado y con stub, no implementado.

## 2. Descripción general y contexto VcM

AquaChile opera entre la IX Región y Magallanes (genética, agua dulce, mar, plantas, comercialización). El dolor es administrativo: la psicóloga pierde tiempo clínico en crear carpetas manuales (`analista/mes/candidato`), copiar y pegar entre transcripción, Word e Informe.xlsx celda por celda, y conciliar Excel con Planner. El requisito de confidencialidad de M. V. Bustamante (transcripción 16:45) establece que solo el equipo de Reclutamiento y Selección puede ver la información.

El MVP académico (Vía 1) no requiere licencias corporativas: React + Go (stub) + Supabase (solo metadata, blobs simulados). La Vía 2 híbrida M365 queda como extensión y no forma parte de la nota del Parcial 2.

## 3. Actores y roles

| Rol | Quién | Permisos en MVP |
|---|---|---|
| Postulante externo | Cualquier persona (sin cuenta) | Solo `POST /postular` (crear su propia postulación). Sin lectura ni listado. |
| Analista de Reclutamiento | Registra y tria | Ve postulaciones `PENDIENTE`, acepta/rechaza, registra solicitudes (12 campos), ve solo sus solicitudes. |
| Profesional Evaluador (psicólogo) | Evalúa | Consulta asignadas, registra evaluación, actualiza estado, único que aprueba y envía. |
| Jefatura | Supervisa | Solo lectura + métricas. Sin edición ni aprobación. |

Mapeo a equipo del curso: Vicente diseña y asegura estos roles; Nicolás los implementa en componentes y guards de UI; Jeremy los respalda en modelo y RLS futura.

## 4. Requisitos funcionales

### 4.1 Portal público (previo al Analista)
* **RF-PUB-01 Crear postulación.** Campos: nombre completo, correo, cargo de interés, familia de cargo (catálogo 14), enlace a CV (opcional), consentimiento de tratamiento de datos (obligatorio). Validación en cliente y servidor. Respuesta genérica de éxito que no revela si el correo ya postuló.
* **RF-PUB-02 Protecciones anti-abuso.** Límite 5 envíos/hora por IP con bloqueo temporal 24h tras 10 intentos; campo honeypot invisible; validación estricta de tipo y tamaño de archivo; CORS restringido al dominio del portal; sin endpoint público de listado, detalle o búsqueda; mensajes de error genéricos.
* **RF-PUB-03 TTL y retención.** Toda postulación nace `PENDIENTE` con `expires_at = created_at + 15 días`. Sin triaje antes del vencimiento pasa a `EXPIRADA` y se anonimiza (nombre parcial, correo hasheado, CV eliminado). `RECHAZADA` se anonimiza a 30 días. `ACEPTADA` hereda retención de solicitudes internas. Job diario de purga. En Parcial 2 el job es simulado con datos y una prueba unitaria de transición por fecha.
* **RF-PUB-04 Trazabilidad mínima.** Se guarda `ip_hash` con sal (nunca IP en claro), `user_agent` resumido, fecha de creación. Sin PII en logs.

### 4.2 Triaje del Analista
* **RF-TRI-01 Bandeja de pendientes.** Lista `PENDIENTE` ordenada por antigüedad con alerta SLA si supera 2 días sin decidir.
* **RF-TRI-02 Aceptar.** Crea una `solicitud_evaluacion` en estado Evaluación Recibida precargando nombre, cargo de interés y familia. Registra evento con actor.
* **RF-TRI-03 Rechazar.** Exige motivo de lista cerrada. Registra evento con actor. No elimina el registro (pasa a `RECHAZADA` hasta purga por TTL).

### 4.3 Solicitud de evaluación (12 campos exactos del caso)
* **RF-SOL-01.** 1 Reclutador (lista 5: Belén del Río, Camila Muñoz, Carolina Hott, Cristóbal Bunster, Daniela Machuca), 2 Nombre candidato/a, 3 Origen (EXTERNO/INTERNO), 4 Familia cargo (catálogo canónico 14), 5 Nombre del cargo, 6 Ubicación, 7 Requiere referencias (SÍ/NO), 8 CECO, 9 CV adjunto, 10 Descriptor adjunto, 11 Aspectos a indagar, 12 Referido solo-externos (SÍ/NO).
* **RF-SOL-02.** Reglas: referido SÍ bloqueado si origen INTERNO; CV y descriptor obligatorios; carpeta destino auto `analista/mes/candidato-cargo` (simulada en MVP).
* **RF-SOL-03.** Bandeja editable inline, filtros por familia/estado/reclutador/categoría/texto, paginación 25/50, exportación CSV.

### 4.4 Seguimiento y evaluación
* **RF-SEG-01 Planner.** 4 columnas espejo de estados. Arrastrar tarjeta cambia estado. Al llegar a Informe enviado se setea fecha de envío.
* **RF-SEG-02 Archivos.** Navegación analista/mes/candidato con 3 archivos simulados (CV, Entrevista, Informe). Preview sin edición de Excel.
* **RF-SEG-03 Informe selección.** Plantilla genérica: 5 competencias (Adaptación, Comunicación, Trabajo en equipo, Responsabilidad, Ajuste técnico) escala 1-5, evidencia con citas, síntesis, fortalezas, brechas, ajuste ALTO/MEDIO/BAJO, categoría final (Recomendado / Recomendado con observaciones / No recomendado). Sin evidencia se declara, no se inventa.
* **RF-SEG-04 Aprobar y enviar.** Solo Evaluador. Exige categoría. Simula envío al analista y cierre en Planner. Frontend nunca escribe estado directo: toda transición pasa por capa de servicio y evento de auditoría.

### 4.5 Métricas
* **RF-MET-01.** Donut categoría (508/133/114 sobre 755), barras por familia interno/externo, tabla por reclutador, tendencia mensual mar-ago 2026, gauge timing 2 días. Fuente: fixtures, endpoint `GET /metricas` mockeado.

## 5. Requisitos no funcionales

* **RNF-01 Responsivo.** Tailwind CSS. Grilla `1 columna en móvil, 2 en md, 4 en xl`. Tabla con scroll horizontal. Drawer `w-full en móvil, max-w-xl en desktop`. Evidencia desktop + móvil en informe.
* **RNF-02 Rendimiento.** Paginación máxima 200 filas, render solo visible, búsqueda con debounce.
* **RNF-03 Seguridad y confidencialidad.** Datos públicos aislados en `postulaciones_publicas`, sin lectura pública. Datos internos solo equipo de reclutamiento. Cero PII real en repo, demo y tests. Secretos solo por variables de entorno (solo nombres en repo).
* **RNF-04 Calidad.** Suite Vitest de frontend en verde, cobertura medida, análisis documentado.
* **RNF-05 Portabilidad taller.** `pnpm install`, `pnpm dev`, `pnpm test` reproducibles en máquina limpia de alto cómputo.

## 6. Modelo de datos (resumen lógico, detalle en `supabase/schema.sql`)

* `postulaciones_publicas(id, nombre_completo, correo_hash, cargo_interes, familia_cargo, cv_ref, estado PENDIENTE/ACEPTADA/RECHAZADA/EXPIRADA, motivo_rechazo, ip_hash, created_at, expires_at, decided_by, decided_at)`. Índices en `estado, expires_at`.
* `candidatos(id, nombre_completo, origen)`. Talent pool con deduplicación por nombre normalizado.
* `solicitudes_evaluacion(id, candidato_id, analista_solicitante, reclutador_asignado, familia_cargo, nombre_cargo, ubicacion, unidad, ceco, estado, fechas solicitud/entrevista/envio, categoria, llm_output simulado, error_code/detail)`.
* `familias_cargo_plantillas(nombre_familia, template_ref, cell_mapping)`. Catálogo 14 canónico.
* `estados_flujo(Evaluacion_Recibida, Entrevista_Agendada, Entrevista_Realizada, Informe_Enviado)`.
* `eventos(solicitud_id, from_estado, to_estado, actor, payload, created_at)`. Auditoría total.

## 7. Interfaces y navegación

Rutas: `/postular` (pública, layout mínimo sin menú interno), `/` (Inicio), `/solicitud/nueva`, `/bandeja`, `/triaje`, `/planner`, `/archivos`, `/metricas`, `/admin` (auditoría). Navegación lateral interna, breadcrumb, búsqueda global Ctrl+K, notificaciones y drawer de detalle.

### 7.1 Implementación actual (2026-11-05)

| Ruta | Estado | Qué hace |
|---|---|---|
| `/` | Implementada | Landing pública, vacantes y acceso interno. |
| `/postular` | Implementada | Formulario público, consentimiento, honeypot y enlace a CV. |
| `/login` | Implementada | Login demo por correo con cuentas de rol. |
| `/panel` | Implementada | Dashboard con cuatro KPIs y últimas solicitudes. |
| `/candidatos` | Implementada | Listado y búsqueda de candidatos. |
| `/candidatos/nuevo`, `/candidatos/:id` | Implementadas | Alta y edición de candidato. |
| `/solicitudes` | Implementada | Listado con filtros por estado, familia, responsable y fechas. |
| `/solicitudes/nueva`, `/solicitudes/:id` | Implementadas | Alta y detalle con evaluación. |
| `/postulaciones` | Implementada | Revisión, aceptación y rechazo de postulaciones. |
| `/planner` | Implementada | Tablero persistente de cuatro etapas. |
| `/archivos`, `/archivos/:solicitudId` | Implementadas | Carpetas y documentos de la solicitud. |
| `/bandeja`, `/triaje`, `/metricas`, `/admin` | **No implementadas** | Hoja de ruta del ERS; no existen en el router actual. |

La evaluación se registra dentro de `/solicitudes/:id` (`EvaluacionSeccion`), no en una ruta separada. El asistente Salmi se muestra como widget interno y también en `/asistente`.

## 8. Criterios de aceptación por indicador de rúbrica

* **IE2.1.1.** `frontend/` Vite + React + TypeScript corre con pnpm, estructura `pages/components/api/lib/context/test` documentada en el README, rutas funcionales con datos persistidos.
* **IE2.1.2.** Cada componente declara props tipadas y estados; diseño Tailwind verificado en 360 px y 1440 px (capturas en informe).
* **IE2.2.1.** Pruebas de frontend listadas en `docs/frontend/COBERTURA_TESTING.md`, todas en verde con Vitest.
* **IE2.3.1.** Configuración de Vitest + mocks + reporte `coverage/` + análisis en el documento de cobertura.

## 9. Trazabilidad rúbrica-requisito-componente-prueba

| Indicador | Requisito | Componente | Prueba |
|---|---|---|---|
| IE2.1.1 | RF-SOL-01, RF-SEG-01, RF-MET-01 | `App`, `Layout`, `RutaPrivada` | `App.test.tsx` |
| IE2.1.2 | RF-SOL-01/02, RF-SEG-01/03, RF-PUB-01 | `CandidatoFormPage`, `SolicitudesPage`, `PlannerPage`, `EvaluacionSeccion`, `PostularPage`, `InicioPage` | Filtros, mover, evaluar |
| IE2.2.1 (1-2) | RF-PUB-01/02 | `PostularPage` | Validación y consentimiento |
| IE2.2.1 (3) | RF-PUB-03 | Datos ficticios y reglas de fecha | `validaciones.test.ts` |
| IE2.2.1 (4-5) | RF-TRI-02/03 | `PostulacionesPage` | Aceptar crea solicitud, rechazar |
| IE2.2.1 (6-10) | RF-SOL-03, RF-SEG-01/04, RF-MET-01, roles | `CandidatosPage`, `SolicitudesPage`, `PlannerPage`, `SolicitudDetallePage`, `InicioPage` | Filtros, mover, evaluar, indicadores, permisos |
| IE2.3.1 | RNF-04 | Vitest, mocks y cobertura | `COBERTURA_TESTING.md` |

## 10. Supuestos, restricciones y riesgos

1. Datos 100% ficticios (fixture Marcos T. y lote 70). Prohibido subir PII o archivos reales.
2. Sin tenant E5 disponible: Graph/SharePoint/Planner son mocks con contrato documentado en `docs/arquitectura/ARQUITECTURA.md`.
3. Captcha real (Turnstile) y antivirus quedan para fase final por costo y tiempo; en MVP se implementan honeypot + validación + rate-limit simulado.
4. Riesgo de configuración Vitest+React: mitigado con la configuración existente de Vite.
5. `index.html` de raíz es prototipo v0 no evaluable; la entrega evaluable es `frontend/`.
