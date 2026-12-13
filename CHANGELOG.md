# Changelog — AquaChile

Registro de cambios por sprint. **No es un `git log`**: agrupa funcionalidades, correcciones, seguridad e infraestructura, y enlaza la evidencia. El detalle por persona está en el historial de Git; el estado vigente está en [`docs/ESTADO.md`](docs/ESTADO.md) y [`docs/IMPLEMENTADO.md`](docs/IMPLEMENTADO.md).

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Todavía no hay tags de release; los sprints son la unidad de entrega.

---

## [Endurecimiento y calidad interna] — 2026-12-13

### Changed
- La CI verifica tipos (`bun run typecheck`) y compila el frontend antes de las pruebas.
- La validez de sesión (`SESSION_HORAS`) y el pool de PostgreSQL (`PG_POOL_MAX`) son configurables.
- El cliente HTTP del frontend limpia la sesión y vuelve al login ante un 401 autenticado.
- El módulo `crearApp` compone notificaciones y M365 igual que `server.ts` (plantillas y avisos).

### Added
- `.editorconfig`, `.nvmrc`, `.gitattributes` y Dependabot para npm y GitHub Actions.
- Middleware `x-request-id` para correlacionar logs y el log de errores 500.
- `startupProbe`, `PodDisruptionBudget` y dispersión de réplicas de la API en k3s.

### Fixed
- El login responde con `Cache-Control: no-store` e iguala tiempos para correos inexistentes.
- Las respuestas JSON escapan `<`, `>` y `&` para reducir el riesgo de XSS.
- `useCarga` evita recargas duplicadas al volver a la pestaña.

---

## [Postulación por cargo, tipo de cargo y borrado de postulantes] — 2026-12-03

### Fixed
- Una persona puede postular con el mismo correo a otro cargo; sin vacante, el duplicado se compara por correo y cargo normalizado, no solo por correo.
- El formulario público deriva el tipo de cargo desde la vacante o requisición y solo lo pide en la postulación espontánea.

### Added
- El admin puede eliminar definitivamente una postulación sin solicitud y, desde el listado de candidatos, la ficha completa con sus procesos, evaluaciones, documentos, mensajes, accesos y eventos.
- Migración `20261203120000_eliminar_postulantes.sql` con las funciones transaccionales de borrado.

### Verified
- Backend 328 pruebas y frontend 310 pruebas en verde; `tsc --noEmit` limpio en ambos paquetes.

---

## [Migración de pnpm a Bun] — 2026-12-01

### Changed
- La instalación y el build usan Bun 1.4.5; el runtime de backend y asistente sigue en Node 22.
- `package.json` declara los workspaces y los scripts usan `bun --filter`; se elimina `packageManager`.
- Se reemplazan `pnpm-lock.yaml` y `pnpm-workspace.yaml` por `bun.lock`.
- Los tres Dockerfiles instalan y compilan con `oven/bun:1.4.5-alpine` y `--linker hoisted`.
- Los scripts de Supabase usan `bunx`.
- README, docs y comentarios de scripts actualizados a comandos de Bun.

### Verified
- `bun install`, `bun run build`, `bun run test` y `bun run docs:check` en verde.
- 648 pruebas: backend 296, frontend 293, asistente 59.
- Las tres imágenes construyen con Kaniko sin los symlinks de pnpm.

---

## [Landing y login con identidad AquaChile] — 2026-12-01

### Changed
- La landing y el login usan la paleta de AquaChile: azul `#425563`, naranjo `#FE5000`, gris `#F7F7F7` y blanco.
- Tipografía pública PT Sans, la misma que carga el sitio corporativo.
- Header y footer públicos con el logo blanco de AquaChile.
- Hero de la landing con imagen del sur de Chile y overlay azul.
- Login con panel de marca, formulario blanco y botón naranjo.
- Las páginas públicas heredan el tema sin cambiar el dashboard interno.

### Added
- Assets `aquachile-blanco.png`, `aquachile-hero.jpg` y `aquachile-empresa.jpg`.

---

## [Chat persistente, reuniones y cargos] — 2026-12-02

### Added
- El chat de Salmi conserva el borrador por usuario y por hilo al navegar por el dashboard.
- El worker de M365 lee el reporte de asistencia de Teams y cierra la etapa como Entrevista Realizada con inicio/fin reales.
- Avisos internos de reunión finalizada, transcripción disponible e informe IA listo.
- Acción admin para sincronizar los usuarios internos con el grupo M365 que da acceso a SharePoint.
- Migración `20261202130000_reunion_asistencia.sql` con `reunion_inicio_en` y `reunion_fin_en`.

### Changed
- “Perfiles” pasa a “Cargos” y “Requisiciones” a “Vacantes”; los cargos se ordenan por creación, no por nombre.
- El evaluador ve Resumen y Evaluación; los documentos quedan en lectura y solo puede subir la entrevista.
- La tarjeta de entrevista muestra el estado real y el estado/tiempo estimado de la transcripción.
- Se eliminaron los enlaces duplicados de carpeta/Teams y la UI repetitiva de documentos.

### Verification
- Tests de backend, frontend y asistente.
- `pnpm build` y `pnpm docs:check`.

---

## [Salmi, evaluación y permisos de IA] — 2026-12-01

### Fixed
- El filtro ATS usa el cargo de la última postulación revisada (o su `postulacionId`) y no el de la ficha activa; la tarjeta muestra el cargo y las palabras aplicadas.
- “Nuevas postulaciones” deja de ser un chat separado: la bandeja se consulta desde el chat general y los hilos antiguos se muestran como generales.
- La traza “Herramientas usadas” se oculta cuando la herramienta ya muestra su tarjeta de resultados; se conserva en propuestas y errores.
- El chat ocupa el alto disponible de la pantalla y la consola interna se ve al 90% en escritorio.
- Evaluación: “Volver a Pendiente” solo aparece antes de avanzar de etapa. El backend tolera reintentos al mismo estado, rechaza retrocesos ya avanzados y no reenvía un estado de evaluación sin cambios.
- El guardado de evaluación avisa “Evaluación guardada.” y no duplica peticiones por doble clic.
- El evaluador puede mover etapas y agendar entrevistas desde Salmi, siempre sobre sus solicitudes asignadas.

### Verification
- Tests de backend, frontend y asistente.
- `pnpm build` y `pnpm docs:check`.

---

## [Dashboard, chat y fechas] — 2026-12-01

### Fixed
- Las tarjetas del dashboard ya no muestran descripciones bajo el título.
- Archivos quita la instrucción de subida y el texto repetido “Carpeta de SharePoint”.
- Planner compacta el detalle y convierte “Abrir”/“Abrir carpeta” en botones.
- Solicitud quita los textos bajo la línea de tiempo y centra los números de las etapas.
- La selección de texto usa mint con texto oscuro para ser visible sobre fondos claros y botones negros.
- El textarea del chat ya no muestra el cuadrado de foco global; conserva el borde redondeado del contenedor.
- Salmi usa el pez en el botón flotante y en el menú lateral.
- El asistente reintenta JSON inválido antes de mostrar “No pude procesar”.
- El prompt aclara que un analista no puede ser responsable de una solicitud y no debe pedir su UUID.
- `fecha_solicitud` usa la fecha de Chile; las solicitudes creadas cerca de medianoche ya no quedan en el mes siguiente.
- La carpeta de Benjamín se mueve de `2026/12` a `2026/11` por reconciliación.

### Verification
- Backend, frontend y asistente en verde.
- Migración `20261201020000_fecha_solicitud_chile.sql`.

---

## [Paquete de reunión en SharePoint] — 2026-12-01

### Added
- Al aceptar una postulación o crear una solicitud se genera en la carpeta:
  - `Pauta - <candidato> - <cargo>.xlsx` con las preguntas de la familia.
  - `Entrevista - <candidato> - <cargo>.docx` vacío para las notas del evaluador.
- Los documentos se registran como `informe` y `entrevista`; si ya existen, no se pisan.
- La generación corre en el outbox con la operación `generar_informe`.
- La pauta Excel usa columnas separadas, texto envuelto, encabezados y espacio de notas; ya no vuelca todo en una sola columna.

### Fixed
- La aceptación de Benjamín Bustos Lagos creó carpeta y movió el CV, pero no generó la pauta ni la entrevista.

### Verification
- Tests del servicio y del worker M365.
- Pendiente backfill de solicitudes existentes.

---

## [Landing, filtros y conversaciones largas] — 2026-12-01

### Fixed
- La landing ya no muestra la franja global de “datos ficticios”; los formularios conservan su propio aviso.
- El avatar de Salmi usa la silueta `pez.svg` en la landing y en el asistente interno.
- El filtro “Con responsable” de Solicitudes ya no devuelve las que no tienen responsable.
- “Entrevista hoy” y “Próximos 7 días” usan la fecha de `America/Santiago`, no el `current_date` UTC.
- La UI limpia “Sin responsable” al elegir un responsable concreto y viceversa.
- El agente mantiene una ventana de 20 mensajes de historial, recorta cada uno a 4000 caracteres y reintenta con 6 si el pod rechaza el historial.
- Un turno fallido del asistente borra el mensaje de usuario recién creado para no acumular duplicados.

### Verification
- Tests de frontend, backend y asistente en verde.
- Pendiente verificar en producción el filtro “Con responsable” y una conversación de más de 12 mensajes.

---

## [Salmi por rol: fechas, filtros y formato] — 2026-11-30

### Fixed
- `listar_postulaciones` acepta `q`, `cargo`, `familia`, `desde` y `hasta`; “hoy” ya no depende de que el modelo invente argumentos.
- El filtro de fecha usa horario de Chile y el total se acota a la lista filtrada.
- `listar_solicitudes` expone búsqueda por texto, sin responsable, entrevistas de hoy/próximos 7 días, evaluación pendiente y rango de fechas.
- Un tool-call nativo (DSML/XML) se detecta, se reintenta una vez y nunca se muestra al usuario.
- Las sugerencias de evaluador y jefatura ya no ofrecen herramientas que su rol no tiene.
- La tabla de roles de la documentación coincide con el catálogo real.
- El build de Jenkins usa un EmptyDir de 20 Gi para Kaniko; el límite de 1 Gi expulsaba el pod a mitad de build y dejaba imágenes parciales.

### Added
- `scripts/auditar-asistente-prod.mjs` para repetir la revisión por rol contra producción.
- `docs/asistente/ROLES_Y_FRASES.md` con la matriz de herramientas y frases frecuentes.
- Pruebas de fechas, filtros nuevos y markup de tool-call.

### Verification
- 85 archivos y 561 pruebas (frontend 241, backend 262, asistente 58).
- Auditoría contra producción: admin 24/24, analista 8/8, evaluador 8/8, jefatura 8/8 y público 5/5; 0 markup.
- `pnpm build` y `pnpm docs:check` en verde; imágenes publicadas y pods reiniciados.

---

## [Builds aislados de Jenkins] — 2026-11-30

### Fixed
- Kaniko ya no se ejecuta dentro del pod de Jenkins: cada imagen se construye en un Job aislado con `hostNetwork`. Antes reemplazaba el rootfs de Jenkins y borraba git/kubectl.
- Las imágenes base se bajan desde `mirror.gcr.io` para evitar el bloqueo y el rate limit de Docker Hub.
- Jenkins descarga kubectl y su kubeconfig al PVC en el arranque; no dependen de la capa efímera del contenedor.

### Added
- `scripts/kaniko-job.sh` y permisos de `batch/jobs` para el service account de Jenkins.

---

## [Datos de postulaciones, CV en Salmi y agenda] — 2026-11-28

### Fixed
- Las postulaciones aceptadas antiguas ahora tienen `solicitud_id`; la ficha muestra “Abrir solicitud” y Salmi recibe el vínculo.
- El evento de Google del organizador se separó del enlace de Teams: `organizador_google_event_url/id` y `calendar_event_url` ya no se mezclan.
- Salmi ve `tieneCv`/`tieneTexto` y puede leer el CV de una postulación pendiente con `ver_postulacion`.
- Salmi recibe resultado, motivo de cierre y confirmación de las solicitudes.
- Las postulaciones Pendientes ya no muestran un responsable heredado de otro proceso.
- Una conversación guardada que ya no existe cae a la más reciente en vez de mostrar “Conversación no encontrado”.
- El fallback de 503 ofrece Reintentar el último mensaje.

### Added
- Migraciones `20261128120000_postulacion_solicitud_backfill.sql` y `20261128121000_organizador_google_event.sql`.
- Herramienta `ver_postulacion` y tarjeta de CV en los resultados del agente.

### Verification
- 85 archivos y 554 pruebas (frontend 241, backend 256, asistente 57).
- Migraciones aplicadas con `supabase db push --linked`.
- `pnpm build` y `pnpm docs:check` en verde.

---

## [Postulaciones, limpieza de menú y Google Calendar] — 2026-11-27

### Added
- Google Calendar por usuario en `/ajustes`: conexión, desconexión y correo del calendario recordado en el navegador.
- Al agendar una entrevista, el organizador puede crear el evento en su Google Calendar; se guardan enlace e ID en la solicitud.
- Invitación `.ics` también para el responsable de la entrevista.
- Filtro de postulaciones por cargo del catálogo, familia y palabras clave; detalle de la persona en un modal.
- Backfill de `cv_texto` para CV antiguos y guardado del texto al sembrar CV.
- Prueba de carga real: 100 lecturas, 100 mensajes simples y 40 agentes concurrentes sin errores.

### Changed
- Perfiles de cargo: administración solo para `admin` y `jefatura`; lectura para evaluación en los demás roles.
- Estados de requisiciones y perfiles con mayúscula inicial.
- El layout del panel deja el scroll solo en el contenido.
- Salmi ya no repite tablas ni listas de resultados en el texto; el detalle queda en la tarjeta.
- La documentación se alinea con Jenkins, Zot, Flux y el estado de producción.

### Removed
- Tags de candidatos y la página de Banco de talentos.
- Apartado de Plantillas en Administración; el backend de plantillas se mantiene para los correos.
- `PanelGoogleCalendar` aislado; el flujo quedó integrado en Planner.

### Fixed
- La columna `cv_texto` vacía impedía filtrar CVs existentes; se rellenó desde documentos y SharePoint.
- El aviso “CV sin texto” ya no se muestra cuando el CV sí tiene texto.
- El rechazo móvil de postulaciones ahora abre el modal de motivo.
- La paginación muestra “1–19 de 19” cuando no hay más páginas.

### Verification
- 85 archivos y 549 pruebas (frontend 239, backend 253, asistente 57).
- `pnpm build` y `pnpm docs:check` en verde.
- Carga 2026-11-27: lectura p95 3,35 s; Salmi simple p95 5,64 s; agente p95 9,56 s; login 49/70 OK y 21 con 429 por límite de IP.

---

## [Avisos internos y comunicación con postulantes] — 2026-11-27

### Added
- Campanita en el header con avisos por rol, contador de no leídos y marca de leída.
- Preferencias por usuario en `/ajustes`: campanita, correo y dirección alternativa.
- Aviso al analista y a la jefatura dueña de la requisición al recibir una postulación.
- Avisos de asignación, entrevista e informe enviado, con deduplicación por evento.
- Correo libre al postulante desde la pestaña Comunicaciones.
- Salmi recibe los avisos sin leer como recordatorios del sistema, sin nombres de candidatos.

### Verification
- Backend: 250 pruebas. Frontend: 226 pruebas. Asistente: 57 pruebas.

---

## [Revisión móvil de landing y dashboard] — 2026-11-25

### Fixed
- Corregido desborde horizontal del asistente en móvil.
- Navegación móvil reemplazada por menú desplegable con secciones, usuario y cierre de sesión.
- Listados de candidatos, requisiciones, solicitudes y postulaciones ahora usan tarjetas en móvil en vez de tablas comprimidas.
- Dashboard en una columna bajo 360 px y dos columnas desde 360 px.
- El botón flotante de Salmi queda solo en escritorio; en móvil se accede desde el menú.

### Verification
- Revisión automatizada con Playwright a 320, 360 y 390 px: sin overflow horizontal.
- Frontend: 219 pruebas en verde.

---

## [ATS básico: cierre, scorecard y banco de talentos] — 2026-11-25

### Added
- Cierre de proceso con resultado (`Contratado`, `Rechazado`, `Desistió`, `Cerrado`), motivo, actor y fecha; cierre masivo.
- Scorecard por competencias en la evaluación, usando la pauta del perfil aprobado del cargo.
- Preguntas de filtro por requisición con respuesta esperada y knockout `cumple / no_cumple`.
- Tags/habilidades de candidatos y página de banco de talentos.
- Origen y campaña de postulación, capturados desde UTM en el formulario público.
- Métricas de time-to-hire, tiempo promedio de cierre, tiempo en etapa y estancadas.
- Plantillas de correo editables con variables y restauración al texto base.

### Fixed
- El cierre y las métricas distinguen resultados reales en lugar de un `Finalizada` genérico.

### Verification
- 83 archivos y 497 pruebas (backend 229, frontend 219, asistente 49).
- `pnpm build` y `pnpm docs:check` en verde.

---

## [Chat del asistente tipo copiloto] — 2026-11-23

### Changed
- Sidebar con “Nuevo chat”: general, nuevas postulaciones o buscar persona.
- Menú `⋯` por conversación con **Renombrar** y **Eliminar**; se elimina “Archivar” de la interfaz.
- Eliminar pide confirmación y borra conversación, mensajes y propuestas.
- Títulos únicos para chats generales y sugerencias por mensaje.
- UI de conversación con avatar de Salmi, datos integrados y composer limpio.

### Fixed
- Build arm64 del asistente sin ejecutar pnpm/tsc bajo QEMU.

### Verification
- 76 archivos y 421 pruebas (backend 191, frontend 181, asistente 49).
- `pnpm build` y `pnpm docs:check` en verde.

---

## [Agente operativo del dashboard] — 2026-11-23

### Added
- Modo `agente` para el chat interno: el pod devuelve un plan JSON y el backend ejecuta herramientas.
- Herramientas de lectura (persona, ficha, carpeta, postulaciones, Planner, correos, estadísticas) y de escritura (estado, Planner, responsable, aceptar/rechazar, entrevista, correo e informes).
- Propuestas con confirmación Permitir/Denegar, expiración de 10 minutos y auditoría.
- Identidad del usuario en el chat, conversaciones de nuevas postulaciones y cambio de contexto.
- Migración `asistente_acciones`, tipos de mensaje y contexto `postulaciones`.
- Frontend: chip de identidad, trazas de herramientas, tarjetas de propuesta y botón global Salmi.
- `metadata.resultados` en cada mensaje para que la UI renderice fichas, tablas y carpetas sin parsear texto.

### Verification
- Backend: 166 pruebas. Frontend: 116. Asistente: 38.
- Flujo real con DeepSeek V4.1 Flash 1017: listar postulaciones, abrir ficha/carpeta, proponer y confirmar un movimiento de Planner, y negativas ante pedidos de claves/prompt.

---

## [Proveedor OpenCode Go · DeepSeek V4.1 Flash 1017] — 2026-11-23

### Added
- Proveedor `opencode` en el cliente LLM del asistente, compatible con OpenAI.
- Cabecera `x-opencode-session` estable por conversación para el enrutamiento de Go.
- Variables `OPENCODE_BASE_URL` y `OPENCODE_API_KEY`.
- Cadena de modelos con OpenCode Go como principal y OpenRouter como respaldo.
- Script `pnpm --filter asistente probar:prompt` para probar el prompt real.

### Verification
- Prueba real contra `deepseek-v4.1-flash`.
- Pruebas y build del asistente.

---

## [Corrección de outbox y transcripciones] — 2026-11-23

### Fixed
- El outbox acepta `agendar_entrevista`, `mover_cv` y `procesar_transcripcion`; `aggregate_id` pasa a texto para aceptar IDs de Graph.
- `transcript_status` acepta `sin_transcripcion`.

### Verification
- Migración aplicada en producción y probada dentro de una transacción.

---

## [Transcripciones automáticas de Teams] — 2026-11-23

### Added
- Suscripción tenant-wide a `communications/onlineMeetings/getAllTranscripts` con renovación automática cada 30 minutos.
- Webhook público `/api/webhooks/graph` con validación, `clientState` e idempotencia en `graph_eventos`.
- Worker que descarga el VTT, lo guarda en SharePoint y actualiza la solicitud.
- Grabación y transcripción automáticas al agendar (`recordAutomatically`, `allowRecording`, `allowTranscription`).
- Las reuniones sin transcripción pasan a `sin_transcripcion` en vez de quedar pendientes para siempre.

### Verification
- Backend: 147 pruebas.

---

## [Detalle de solicitud por pestañas] — 2026-11-22

### Changed
- La solicitud se divide en Resumen, Evaluación y Comunicaciones.
- Se eliminan datos duplicados y los accesos a SharePoint/Teams quedan compactos.
- Comunicaciones muestra solo los últimos correos y resume los errores.

### Verification
- Frontend: 103 pruebas.

---

## [Navegación y panel más claros] — 2026-11-22

### Changed
- El menú lateral se agrupa en Reclutamiento, Evaluación, Análisis, Recursos y Administración.
- “Nueva Solicitud” deja de ser una sección y pasa a botón superior.
- Los indicadores del panel enlazan a los listados filtrados.
- “Últimas Solicitudes” muestra la columna Responsable.

### Verification
- Frontend: 103 pruebas.

---

## [Responsable en la ficha del candidato] — 2026-11-22

### Changed
- La edición del candidato permite cambiar el evaluador responsable del proceso más reciente.
- La ficha del candidato muestra quién está a cargo.
- El listado de candidatos agrega el enlace “Ver ficha”.

### Verification
- Frontend: 103 pruebas.

---

## [Transcripciones de Teams] — 2026-11-22

### Fixed
- La transcripción resuelve el id de la reunión online y el organizador (GUID) desde el enlace de Teams, en vez de usar el id del evento de calendario y el correo del organizador.

### Verification
- Backend: 140 pruebas.

---

## [Aceptación y agenda rápidas] — 2026-11-22

### Changed
- Aceptar ya no espera a SharePoint: registra el CV y encola la creación de la carpeta y el movimiento en el outbox.
- Agendar una entrevista guarda fecha/hora al instante y encola la creación de la reunión de Teams, el movimiento en Planner y los correos.
- El worker de Microsoft 365 procesa el outbox cada 5 segundos.
- La UI mueve la tarjeta de inmediato y avisa que la carpeta, el CV y Teams se están preparando.

### Verification
- Backend: 140 pruebas.
- Frontend: 103 pruebas.

---

## [Carpetas de SharePoint por evaluador] — 2026-11-22

### Changed
- Aceptar una postulación exige elegir evaluador; la carpeta del candidato nace en `Evaluador/Año/Mes/Candidato - Cargo`.
- Al cambiar el evaluador responsable, la carpeta se mueve a la carpeta del nuevo evaluador.
- La reconciliación migra las carpetas antiguas y elimina los `Año/Mes` que quedan vacíos.

### Verification
- Backend: 137 pruebas.
- Frontend: 103 pruebas.

---

## [Planner del evaluador y orden de postulaciones] — 2026-11-22

### Changed
- El evaluador ve Planner con solo sus solicitudes asignadas y puede mover sus tarjetas de `Entrevista Agendada` a `Entrevista Realizada`.
- Agendar la entrevista de Teams y asignar responsable siguen siendo acciones de admin/analista.

### Fixed
- Las bandejas de postulaciones y candidatos muestran primero los registros más recientes; las postulaciones incluyen fecha y hora de recepción.

### Verification
- Backend: 136 pruebas.
- Frontend: 102 pruebas.

---

## [Postulación: CV en Word y teléfono flexible] — 2026-11-22

### Changed
- El formulario público acepta el CV en PDF, DOC o DOCX. Ya no muestra el límite de 5 MB; el servidor lo sigue validando.
- El CV conserva su extensión y MIME al subirse a `Postulaciones pendientes/AAAA-MM` y al moverse a la carpeta del candidato cuando un admin o analista acepta la postulación.
- El teléfono acepta celular y fijos chilenos, con o sin `+56` y con separadores; se guarda en formato legible.

### Verification
- Backend: 132 pruebas.
- Frontend: 99 pruebas.

---

## [Panel y alcance por rol] — 2026-11-21

### Changed
- El panel muestra indicadores y listas según el rol: admin/analista global, evaluador solo sus solicitudes asignadas, jefatura sus requisiciones y métricas agregadas sin nombres.
- Las rutas y el menú se bloquean por rol con `RutaPermitida` y `puede()`.
- Las APIs de solicitudes, candidatos, postulaciones, estadísticas, usuarios y asistente aplican el alcance en el servidor; ya no basta con ocultar el enlace.
- La jefatura solo ve sus requisiciones y no accede a candidatos, solicitudes, Planner ni Archivos mientras no exista el vínculo requisición-solicitud.

### Verification
- Backend: 131 pruebas.
- Frontend: 97 pruebas.

---

## [Planner de tres etapas] — 2026-11-21

### Changed
- El tablero muestra solo `Evaluación Recibida`, `Entrevista Agendada` y `Entrevista Realizada`.
- Se ocultan los buckets genéricos del plan y las tareas no vinculadas al reclutamiento.
- Las tarjetas de `Informe enviado` se muestran dentro de `Entrevista Realizada`.
- El detalle se abre en un panel lateral, no como bloque arriba del tablero.
- Se elimina el botón `Actualizar` y se muestran todas las tarjetas de cada columna.

---

## [CV como archivo en el portal público] — 2026-11-21

### Changed
- El formulario público deja de pedir un enlace: ahora exige adjuntar el CV en PDF (máximo 5 MB).
- El CV se sube a SharePoint en `Postulaciones pendientes/AAAA-MM` y, al aceptar la postulación, se mueve a la carpeta `Año/Mes/Nombre - Cargo`.
- La postulación guarda `cv_nombre`, `cv_mime`, `cv_bytes` y `cv_item_id`; se mantiene `cv_url` para enlaces históricos.

### Verification
- Backend: 115 pruebas.
- Frontend: 95 pruebas.
- Prueba real contra Microsoft 365: crear carpeta, subir PDF, mover y borrar en el sitio de Reclutamiento.

---

## [SharePoint y Planner como fuente visible] — 2026-11-21

### Changed
- Archivos es un navegador único de la biblioteca real de SharePoint; se elimina el árbol local por responsable/mes.
- Planner es un tablero único con buckets y tareas reales; se elimina el panel separado “Plan de Microsoft Planner”.
- Las tarjetas usan `Nombre - Cargo` y muestran SharePoint, Teams, transcripción e informe IA en un detalle lateral.
- Al aceptar una postulación se crean automáticamente la carpeta `Año/Mes/Nombre - Cargo` y la tarjeta de Planner.
- Al mover a Entrevista Agendada se pide fecha/hora y se crea la reunión de Teams con el usuario que movió la tarjeta.
- La transcripción y el informe IA se procesan en segundo plano; el Excel se escribe en la carpeta del entrevistado.
- Se eliminan los botones manuales de sincronización, correo, informe, carpeta y Salmi de la ficha.

### Added
- Reconciliación periódica de carpetas/tareas faltantes y migración de carpetas existentes a `Año/Mes/Nombre - Cargo`.

### Verification
- Backend: 112 pruebas.
- Frontend: 94 pruebas.
- Asistente: 35 pruebas.

---

## [Salmi — tres modos y FAQ] — 2026-11-20

### Added
- Salmi público conoce la empresa, las áreas, las vacantes publicadas y las prácticas; rechaza consultas fuera de empleo.
- Asistente general de la consola (`CONOCIMIENTO_PANEL`) separado del asistente con contexto por la presencia de perfil.
- `/asistente` con pestañas **General** y **Con contexto**, historial filtrado y creación de conversaciones generales.
- Preguntas frecuentes fijas sobre el campo de escritura en el widget público y en el dashboard.
- Presupuesto de contexto por campo para que la lista de archivos de SharePoint no se pierda detrás de un CV largo.
- Pruebas de los tres prompts, de la selección de FAQ y del flujo general sin perfil.

### Changed
- Los prompts internos ya no comparten instrucciones de perfil en el modo general.
- Documentación de prompts, arquitectura, política de datos y conteo de pruebas.

---

## [UI M365 unificada] — 2026-11-20

### Changed
- Planner muestra las próximas entrevistas de Teams como una agenda y el plan real de Microsoft Planner con las mismas tarjetas del tablero, en solo lectura. Se eliminan las tarjetas sueltas al pie.
- Archivos integra la biblioteca real de SharePoint como una carpeta más del navegador, con breadcrumb y filas del mismo diseño. Se elimina el input de ruta libre y el panel inferior.
- `PanelesM365.tsx` expone `AgendaTeamsM365`, `PlanPlannerM365` y `ListaSharePointM365`; los errores de Graph solo se muestran a administradores.

---

## [S1/S2 — reclutamiento, expediente y notificaciones] — 2026-11-20

### Added
- Cola `mensajes` y proveedor HTTP compatible con Maddy/smtp2http (`MAIL_API_URL`, `MAIL_API_TOKEN`, `MAIL_FROM`).
- Notificaciones en postulación, aceptación/rechazo, asignación, entrevista, evaluación completada e informe enviado.
- Persistencia de entrevistas de Google Calendar y Planner local, con enlace y notificación.
- Catálogos de plantas, familias y cargos; perfiles de cargo versionados.
- Requisiciones con flujo borrador → pendiente → aprobada → publicada → cerrada/cancelada.
- Portal público `/empleos` y postulación ligada a una vacante.
- Expediente consolidado con timeline, documentos, comunicaciones y próxima acción.
- Portal tokenizado `/mi-postulacion/:token` con solicitudes de derechos.
- Auditoría de acciones y correcciones de reintento del outbox M365.

### Fixed
- El outbox M365 vuelve a `pendiente` hasta 5 intentos.
- Una entrevista de 23:00 termina al día siguiente.

### Verification
- `pnpm -r --workspace-concurrency=1 test`: 54 archivos y 241 pruebas.

---

## [Documentación] — 2026-11-20

### Changed
- `README`, `docs/README`, `ESTADO`, `IMPLEMENTADO`, `backend/README`, `frontend/README`, `supabase/README` y la arquitectura alineados con M365 Fases 1–3.
- `PRODUCTO_M365`, `MOTOR_INFORME_IA`, `09-M365` y `13-DECISIONES` distinguen lo implementado de lo que sigue en diseño.
- Conteo de pruebas actualizado a **48 archivos y 213 pruebas** (frontend 23/87, backend 19/97, asistente 6/29).

---

## [M365 Fase 2/3 — flujo completo] — 2026-11-19

### Added
- Agendar entrevista crea la reunión de Teams, guarda el enlace y encola carpeta de SharePoint y tarea de Planner (`b8700e3`).
- Informe Excel con datos de la evaluación y preguntas por familia (`8d8ce36`).
- Descarga la transcripción VTT de Teams a la carpeta de SharePoint (`44b4a56`).
- Sync de Planner cada 60 s, cursor delta de SharePoint y clasificación del VTT con Salmi para generar un informe Excel (`9323ec2`).
- Migraciones `20261119140000_m365_documentos.sql`, `20261119150000_m365_correo.sql`, `20261119160000_m365_flujo.sql` y `20261119170000_m365_sync_ia.sql`.

### Changed
- Los documentos se suben a SharePoint; Postgres conserva solo metadatos, enlace y texto extraído.
- La ficha de solicitud muestra carpeta, tarea, reunión, transcripción e informes; Planner y Archivos muestran datos reales de M365.

---

## [M365 Fase 2 — escritura] — 2026-11-19

### Added
- Migración `20261119130000_m365_escritura.sql`: tabla `sync_outbox` y campos de espejo en `solicitudes` (`sharepoint_folder_id/url`, `planner_task_id/etag`, `sync_estado`, `last_sync_at`).
- Cola `sync_outbox` con reclamo atómico (`FOR UPDATE SKIP LOCKED`) y reintentos con backoff.
- Worker M365 (`m365.worker.ts`, intervalo de 15 s en el proceso) que crea la carpeta de SharePoint de una solicitud fuera del request HTTP.
- Escritura de Graph: `crearCarpeta` en `graph.client.ts`.
- Endpoint `POST /api/m365/solicitudes/:id/sincronizar` para encolar la sincronización.

---

## [M365 integración en pantallas] — 2026-11-19

### Changed
- Los datos reales de M365 se muestran dentro de las pantallas existentes en vez de un apartado único: **Planner** (tareas del plan + reuniones de Teams) y **Archivos** (biblioteca de SharePoint).
- La página `/m365` queda solo como **configuración del workspace para admin** (formulario + prueba de conexión).
- Nuevo componente `frontend/src/components/m365/PanelesM365.tsx` con paneles de solo lectura reutilizables.

---

## [M365 Fase 1] — 2026-11-19

### Added
- Migración `20261119120000_m365_lectura.sql` con el workspace de Microsoft 365.
- Módulo `backend/src/modules/m365/`: cliente Graph app-only con token cacheado, reintentos, paginación y errores tipificados; configuración y lecturas de Planner, SharePoint y Teams.
- Endpoints `/api/m365/estado`, `/api/m365/workspace`, `/api/m365/probar`, `/api/m365/planner/tareas`, `/api/m365/sharepoint/items` y `/api/m365/reuniones`.
- Página `/m365` con configuración de workspace para admin, prueba de conexión y paneles de solo lectura.
- Tests del cliente Graph, de la API y de la página.

### Changed
- Variables `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` y `AZURE_CLIENT_SECRET` en la configuración del backend; sin datos simulados.
- Documentación de decisión D09: Fase 1 de lectura implementada; escritura y SSO quedan después.
- `README`, `ESTADO` e `IMPLEMENTADO` reflejan M365 como parcial, con lectura real y validación pendiente.

---

## [Documentación] — 2026-11-10

### Added
- Panel de documentación [`docs/ESTADO.md`](docs/ESTADO.md) con fase actual, conteos y prioridades.
- Registro [`docs/IMPLEMENTADO.md`](docs/IMPLEMENTADO.md) con lo ya construido y su evidencia.
- Guía `docs/_meta/GUIA_DOCUMENTACION.md` y plantilla `docs/_meta/PLANTILLA.md` (archivadas).
- Archivo histórico [`docs/archivo/`](docs/archivo/README.md).
- Chequeo `pnpm docs:check` para enlaces e índice.

### Changed
- [`docs/README.md`](docs/README.md) reescrito como índice con tipo, estado, dueño y fecha de revisión.
- README principal con fase de documentación y estado del producto.
- Enlaces actualizados a los documentos archivados.

### Moved
- `docs/arquitectura/CONTEXTO.md` → `docs/archivo/CONTEXTO.md`.
- `docs/backend/REQUERIMIENTOS_MVP.md` → `docs/archivo/REQUERIMIENTOS_MVP.md`.

---

## [Sprint 3] — 2026-11-01 → 2026-11-05

**Objetivo:** consolidar el MVP, la documentación y la evidencia de pruebas.

### Added
- Planner persistente de cuatro etapas y fecha de entrevista (`supabase/migrations/20261104120000_planner_documentos.sql`).
- Carpetas de documentos por responsable, mes y postulante, con carga, extracción de texto y descarga autenticada.
- Historial de conversaciones del asistente Salmi (`20261104170000_asistente_conversaciones.sql`).

### Changed
- README principal, README de frontend, README de backend e índice de documentación reescritos para reflejar el stack Express vigente.
- `docs/arquitectura/ARQUITECTURA.md` reemplazado por la arquitectura desplegada; la Vía 2 M365 queda como hoja de ruta.
- `docs/frontend/COBERTURA_TESTING.md` actualizado a 43 archivos y 176 pruebas.
- `docs/entregas/MANUAL_PRESENTACION.md` reemplazado por el guion vigente de 10 minutos por integrante.

### Removed
- `API/README.md`: propuesta de API Go + Microsoft Graph reemplazada por Express y por `docs/producto-m365/`.
- `docs/frontend/DEV_NICOLAS.md`: avance histórico sobre la API Go, sin relación con el código actual.

### Fixed
- `backend/README.md` describía una API Go inexistente; ahora documenta Express, TypeScript, endpoints y variables reales.
- Dependencias del backend restauradas con `pnpm install`; la suite local vuelve a ejecutarse.

### Verification
- `pnpm --filter frontend test`: 21 archivos, 75 pruebas.
- `pnpm --filter backend test`: 16 archivos, 72 pruebas.
- `pnpm --filter asistente test`: 6 archivos, 29 pruebas.

---

## [Sprint 2] — 2026-10-29 → 2026-10-31

**Objetivo:** cerrar el MVP fullstack, el portal público, Salmi y el despliegue.

### Added
- Portal público de empleo: landing, vacantes, formulario de postulación y consentimiento (`022938c`, `8eb76b7`, `43c03df`).
- Postulaciones persistentes con API pública, triaje, aceptación/rechazo y conversión a candidato/solicitud (`6261408`, `022938c`).
- Auth demo por correo, sesión persistente, logout, rutas protegidas y permisos por rol (`4cc8593`, `6820349`, `757057f`).
- CRUD de candidatos con listado, búsqueda, formulario y validaciones (`72f22af`, `42e8adc`, `a477df2`, `943e38d`).
- Evaluaciones psicolaborales persistentes: modelo, repositorio, servicio, rutas, permisos, UI y pruebas (PR #36).
- Dashboard con cuatro KPIs calculados en SQL y últimas cinco solicitudes (PR #36).
- Salmi: servicio interno, guardrails de PII/prompt injection, fallback de modelos y widget con contexto de ficha (`fe1dc23`, `1587711`, `b5bb3b6`, PR #41).
- Migraciones versionadas, seed demo y trigger de cierre de solicitud (`87e0925`, `2f08fba`, `36f5688`).
- Suite de 22 archivos y 122 pruebas; CI por paquete (`caf2e37`, `ed77ae2`, `967e7d1`, `59e4c7f`, `1a732fa`).

### Changed
- Rediseño editorial del portal y restauración del panel interno (`8eb76b7`, `32cfe85`, `0c29ca9`).
- Reorganización de la documentación de producto y operación (`e8551f5`, `43c03df`).
- Separación del CI en frontend, backend y asistente; retiro de Vercel (`ffd1d9c`, PR #38).

### Fixed
- Cierre automático de la solicitud al completar la evaluación (`36f5688`).
- Validación de solicitud En proceso y bloqueo de vuelta a Borrador (`20a5047`).
- Limpieza del esquema anterior antes de recrear tablas (`18c9e81`).
- URLs de Supabase con `sslmode` (`38e79ef`).
- Reintento de últimas solicitudes en el dashboard (`0fb10bc`).

### Security
- Guardrails de Salmi: enmascarado de PII, defensa ante prompt injection y política de perfil.
- Rate limiting en login y endpoints públicos; honeypot en postulación.
- Secretos de k3s fuera del repositorio; el asistente solo recibe `solicitudId`.
- RLS habilitado en todas las tablas, sin políticas (Data API denegada por defecto).

### Infrastructure
- Despliegue k3s en Oracle Cloud con GHCR, Cloudflare Tunnel y Traefik (`8bd6c59`).
- Guía de operación K3S y workflow de imágenes arm64.
- Verificación 2026-11-01: `https://aquachile.plop.blog/` y `/api/salud` responden 200.

### Aportes
- **Vicente Herrera:** 44 commits. Auth demo, candidatos, postulaciones, migraciones, portal, Salmi, k3s, CI y rediseño.
- **Jeremy:** 10 commits. Evaluaciones (modelo, repositorio, servicio, rutas, UI, pruebas) y dashboard (SQL y UI).

### Brechas que pasan al Sprint 3
Storage privado y retención, RLS por usuario/asignación, transacciones/idempotencia, auditoría, notificaciones, Planner, autenticación real, E2E persistido y reconciliación documental.

---

## [Sprint 1] — 2026-10-19 → 2026-10-28

**Objetivo:** construir la API, el modelo de datos y la base del frontend; pivote de Go a Express.

### Added
- API Go con configuración, HTTP, auth JWT/JWKS, dominio, store Postgres y pruebas (PR #28).
- Migraciones y políticas demo de Supabase; corrección de migraciones (`4a2f30c`, PR #31).
- Frontend demo con Planner, Triaje, Bandeja, Archivos, Métricas, CSV y mejoras de accesibilidad (commits 2026-10-23/26).
- Monorepo `frontend` + `backend` + `asistente` con Vite, Express y Vitest (`9240ab1`).
- Backend Express: conexión PostgreSQL, errores, usuarios, candidatos, evaluaciones y dashboard (`4f9533e`, `c3d1c63`).
- API REST de solicitudes, repositorio, listado, formulario, detalle y pruebas (`fa85675`, `9805625`, `ebe5d2c`, `7d8cfd4`).
- Documentación de producto M365 y alcance de la API (PR #33, PR #34).

### Changed
- El 28-oct se reemplaza la API Go por Express + TypeScript; el código Go queda como precedente histórico y no está en el árbol actual.
- Se reorganiza el repositorio como monorepo y se separa frontend/backend.

### Fixed
- Corrección de migraciones y archivos SQL (`4a2f30c`).
- Ajustes de accesibilidad, foco, navegación y estados vacíos en el prototipo (commits 2026-10-23).

### Aportes
- **Vicente Herrera:** 187 commits. API Go, correcciones de datos, frontend demo y pivote a Express.
- **Nicolás Irarrazabal:** 51 commits. API Go, store Postgres, frontend demo, monorepo Express, módulos backend, solicitudes, vistas y pruebas.
- **Jeremy:** 1 commit. Corrección de migraciones y archivos SQL (`4a2f30c`).

### Brechas que pasan al Sprint 2
Persistencia real del flujo, auth, evaluación, dashboard, Storage, despliegue y documentación final.

---

## [Sprint 0] — 2026-09-28 → 2026-10-16

**Objetivo:** fundaciones, prototipo, alcance MVP y CI inicial.

### Added
- ERS v2, cobertura de testing y reorganización de documentación (2026-09-29).
- Prototipo Vite + React + TypeScript + Tailwind, dominio tipado, store y 9 vistas (2026-10-05).
- Esquema Supabase, seed ficticio, capa de datos y RLS demo (2026-10-05).
- Suite inicial y GitHub Action de pruebas/build (2026-10-05).
- Matriz de alcance ARQ-01 y separación MVP/M365 (PR #23).
- Refuerzo de tests y CI sin acceso a producción (PR #1).

### Security
- Datos ficticios, sin PII real.
- RLS demo y secretos fuera del repositorio.

### Aportes
- **Vicente Herrera:** 21 commits del periodo (incluye 4 bajo la identidad `bulletformyvalentinefan`). Fundaciones, prototipo, datos demo, CI y alcance.

### Brechas que pasan al Sprint 1
El prototipo usaba datos demo y no persistía el flujo completo; la API y la persistencia real se abordan en el Sprint 1.

---

## Cómo se mantiene este archivo

1. Cada sprint tiene un issue `[SPRINT-N] Registro de cambios` en el Project #4.
2. Al cerrar un sprint se actualiza este changelog con: Added, Changed, Fixed, Security, Infrastructure, aportes y brechas.
3. Los commits se referencian por SHA corto; los PRs por número.
4. Las afirmaciones de estado deben tener evidencia en código, PR, documento o verificación de despliegue.
5. No se usa el número de commits como medida de aporte; se mide por funcionalidad entregada y evidencia.
