# 02 · Catálogo de features

> **Objetivo:** una lista única y priorizada de todo lo que se construye, se cambia o se recorta. Cada feature tiene ID, prioridad, estado actual, alcance y criterio de aceptación.
>
> **Prioridades:**
> - **Ahora:** necesario para la siguiente versión demostrable.
> - **Siguiente:** necesario para el producto profesional, después del primer corte.
> - **Después:** valioso, pero no bloquea.
> - **No:** fuera de alcance.
>
> **Slices:** S0 fundación, S1 reclutamiento, S2 expediente, S3 evaluación, S4 entrevista/decisión, S5 confianza, S6 IA/M365.
>
> **Actualización 2026-11-20:** M365 Fases 1–3 ya están implementadas en Express (lectura, escritura, Teams, transcripción e informes Excel). Las filas de este catálogo que dicen “Después” para M365 deben leerse como pendientes de SSO, plantillas/cell mapping e importación delta.

---

## 0. Resumen

| ID | Feature | Prioridad | Slice | Estado actual |
|---|---|---|---|---|
| F01 | Identidad y acceso | Ahora | S0 | Demo por correo |
| F02 | Organización y catálogos | Ahora | S0 | Parcial |
| F03 | Requisiciones | Ahora | S1 | Implementado (parcial) |
| F04 | Perfil de cargo | Ahora | S1 | Implementado (parcial) |
| F05 | Portal de empleo | Ahora | S1 | Portal + postulación |
| F06 | Postulación | Ahora | S1 | Formulario simple |
| F07 | Triaje | Ahora | S1 | Funcional |
| F08 | Expediente único | Ahora | S2 | Implementado (parcial) |
| F09 | Evaluación psicolaboral | Ahora | S3 | Manual |
| F10 | Entrevistas y scorecards | Siguiente | S4 | Solo fecha |
| F11 | Informes | Ahora | S3 | No existe |
| F12 | Comunicaciones | Ahora | S2 | Implementado (parcial) |
| F13 | Portal del candidato | Ahora | S2 | Implementado (parcial) |
| F14 | Dashboard y analítica | Ahora | S4 | 4 KPIs + estadísticas |
| F15 | Auditoría y compliance | Ahora | S0 base / S5 completo | Implementado (parcial) |
| F16 | Documentos y storage | Ahora | S2 | SharePoint |
| F17 | IA | Siguiente | S6 | Salmi |
| F18 | Integraciones | Ahora/Siguiente | S3/S6 | M365 lectura/escritura |
| F19 | Administración | Ahora | S0 base / S5 completo | Parcial |
| F20 | Operación y plataforma | Ahora | S0 | Parcial |

---

## F01 · Identidad y acceso

**Propósito:** que cada persona sea quien dice ser y vea solo lo que le corresponde.

**Hoy:** login por correo sin contraseña; rol desde la base; rutas privadas; sin MFA; sin SSO.

**Cambio:**
- Login con correo + contraseña (o magic link) y sesión persistente.
- Roles en servidor; permisos por recurso.
- MFA opcional.
- Recuperación de acceso.
- Bloqueo por intentos.
- Preparado para SSO (Entra ID/Google) sin implementarlo todavía.

**Incluye:**
- Hash de contraseña (argon2/bcrypt).
- Sesión con expiración y refresh.
- `puede()` en frontend + `exigirRol`/`exigirPermiso` en backend.
- `candidato` como rol separado, sin acceso interno.
- Logout y cierre de sesiones.

**No incluye:**
- SSO real (Siguiente).
- MFA obligatorio.
- Multi-tenant.

**Pantallas:** `/login`, `/recuperar`, `/cuenta` (perfil básico).

**Datos:** `usuarios` (password_hash, estado, ultimo_acceso), `sesiones`.

**Roles:** todos.

**Criterio de aceptación:**
- Sin sesión, toda ruta interna redirige.
- Manipular el navegador no otorga permisos.
- Un usuario desactivado no puede entrar.
- Un candidato no puede acceder a rutas internas.
- Cada acceso a dato sensible queda auditado.

**Dependencias:** F15 base (auditoría), F19 base (administración).

---

## F02 · Organización y catálogos

**Propósito:** modelar la empresa real sin hardcodear todo.

**Hoy:** familias de cargo en código; no hay plantas ni perfiles; los catálogos se cambian con deploy.

**Cambio:**
- Catálogos administrables: plantas, familias, cargos, perfiles, plantillas, feriados, SLA.
- Versionado de perfiles.
- Desactivación en lugar de borrado.
- Seed con datos ficticios de AquaChile.

**Incluye:**
- Plantas/ubicaciones.
- Familias de cargo.
- Cargos.
- Perfiles de cargo.
- Baterías por perfil.
- Plantillas de correo.
- Feriados y zona horaria.
- SLA por etapa.

**No incluye:**
- Estructura organizacional completa (gerencias, centros de costo).
- Nómina.
- Multimoneda.

**Pantallas:** `/administracion/catalogos`, `/administracion/plantas`, `/administracion/perfiles`.

**Datos:** `plantas`, `familias_cargo`, `cargos`, `perfiles_cargo`, `plantillas_mensaje`, `configuracion`.

**Roles:** admin (edita), analista (consulta), jefatura (consulta limitada).

**Criterio de aceptación:**
- Se puede crear una planta y usarla en una requisición.
- Cambiar un perfil no altera evaluaciones pasadas.
- Un catálogo en uso no se borra: se desactiva.
- Los cambios se auditan.

**Dependencias:** F15.

---

## F03 · Requisiciones

**Propósito:** que ninguna vacante empiece sin aprobación, criterio y responsable.

**Hoy:** no existe. Se crea una solicitud directamente.

**Cambio:**
- La jefatura crea una requisición.
- RRHH valida y aprueba.
- Se define headcount, planta, cargo, familia, prioridad, fecha requerida y presupuesto.
- La requisición aprobada habilita la publicación.
- Se cierra cuando se cubre o se cancela.

**Incluye:**
- Crear/editar requisición.
- Flujo de aprobación (jefatura → RRHH → finanzas si aplica).
- Adjuntar descriptor.
- Asignar analista.
- Estados: borrador, pendiente, aprobada, publicada, cerrada, cancelada.
- Historial de cambios.
- Comentarios.

**No incluye:**
- Aprobación por monto con integración ERP.
- Presupuesto real.
- Headcount corporativo.

**Pantallas:** `/requisiciones`, `/requisiciones/:id`, `/requisiciones/nueva`.

**Datos:** `requisiciones`, `requisicion_aprobaciones`, `eventos_auditoria`.

**Roles:** jefatura (crea), analista (gestiona), admin (todo), jefatura de área (aprueba).

**Criterio de aceptación:**
- No se publica sin aprobación.
- Un rechazo queda con motivo y actor.
- Una requisición cerrada no acepta postulaciones.
- Se ve el historial completo.

**Dependencias:** F02, F04, F15.

---

## F04 · Perfil de cargo

**Propósito:** definir qué se evalúa y con qué criterio antes de evaluar.

**Hoy:** solo cargo y familia como texto.

**Cambio:**
- Perfil versionado por cargo/familia/planta.
- Competencias y nivel esperado.
- Batería de tests.
- Preguntas de entrevista.
- Criterios de decisión.
- Aprobación del perfil.

**Incluye:**
- Descriptor.
- Competencias (catálogo).
- Nivel requerido.
- Tests sugeridos.
- Preguntas.
- Versión y vigencia.
- Copia de perfil para nuevo cargo.

**No incluye:**
- 145 competencias.
- Modelo psicométrico propio.
- Calibración estadística.

**Pantallas:** `/administracion/perfiles`, `/administracion/perfiles/:id`, `/requisiciones/:id/perfil`.

**Datos:** `perfiles_cargo` (competencias, batería y preguntas en `jsonb`), `cargos`, `familias_cargo`.

**Roles:** admin, psicólogo, analista.

**Criterio de aceptación:**
- Un perfil se puede versionar.
- Una requisición usa una versión específica.
- Cambiar el perfil no altera evaluaciones históricas.
- El perfil se puede aprobar.

**Dependencias:** F02, F09.

---

## F05 · Portal de empleo

**Propósito:** atraer candidatos con bajo roce y medir la fuente.

**Hoy:** landing con vacantes static y formulario `/postular` sin vacante.

**Cambio:**
- Listado de vacantes publicadas.
- Detalle de vacante.
- Búsqueda y filtros por planta, familia, cargo.
- Postulación ligada a la vacante.
- SEO básico.
- Estado de vacante (abierta/cerrada).

**Incluye:**
- `/empleos`
- `/empleos/:id`
- `/empleos?planta=&familia=&q=`
- Vacantes destacadas.
- Aviso de datos ficticios (mientras sea demo).

**No incluye:**
- Multiposting.
- Bolsa de empleo.
- LinkedIn.
- WhatsApp/QR (Siguiente).

**Pantallas:** `/empleos`, `/empleos/:id`, `/postular/:vacanteId`.

**Datos:** `requisiciones` publicadas, `postulaciones.fuente`.

**Roles:** público; admin/analista gestionan.

**Criterio de aceptación:**
- Un candidato encuentra una vacante y postula.
- La vacante cerrada no aparece.
- La fuente queda registrada.
- La página es usable en 360 px.

**Dependencias:** F03, F06.

---

## F06 · Postulación

**Propósito:** capturar al candidato sin fricción y con consentimiento.

**Hoy:** formulario con nombre, correo, teléfono, cargo, familia, mensaje, CV opcional y consentimiento.

**Cambio:**
- Formulario ligado a vacante.
- Mobile-first de una columna.
- Guardar y continuar.
- Knockout questions.
- CV obligatorio o recomendado según cargo.
- Consentimiento versionado.
- Confirmación con código.
- Detección de duplicados.

**Incluye:**
- Datos mínimos.
- CV.
- Preguntas de filtro.
- Consentimiento.
- Confirmación.
- Correo de recibido.

**No incluye:**
- Firma.
- Video.
- Tests en el formulario.

**Pantallas:** `/postular/:vacanteId`, `/postular/confirmacion`.

**Datos:** `postulaciones` (extender), `consentimientos`, `documentos`.

**Roles:** público.

**Criterio de aceptación:**
- Postular toma menos de 3 minutos.
- Sin consentimiento no se registra.
- El CV se guarda de forma privada.
- El candidato recibe confirmación.
- Un duplicado se detecta.

**Dependencias:** F05, F13, F16.

---

## F07 · Triaje

**Propósito:** convertir postulaciones en expedientes sin perder talento ni duplicar datos.

**Hoy:** bandeja, aceptar/rechazar, paginación, CV. Sin motivo, sin duplicados, sin comunicación.

**Cambio:**
- Bandeja con filtros.
- Resumen de CV (IA o manual).
- Knockout y motivos.
- Aceptar transaccional (candidato + proceso + evento).
- Rechazar con motivo y comunicación.
- Asignar responsable.
- Detección de duplicados.

**Incluye:**
- Filtros por estado, vacante, familia, fuente, fecha.
- Acciones masivas.
- Historial.
- Comentarios internos.

**No incluye:**
- Auto-rechazo por IA.
- Ranking automático.

**Pantallas:** `/postulaciones`, `/postulaciones/:id` (drawer o detalle).

**Datos:** `postulaciones`, `candidatos`, `solicitudes` (proceso), `eventos_auditoria`.

**Roles:** analista, admin.

**Criterio de aceptación:**
- Aceptar dos veces no crea dos procesos.
- Rechazar sin motivo no se permite.
- El candidato recibe comunicación.
- El duplicado se resuelve.

**Dependencias:** F06, F08, F12, F15.

---

## F08 · Expediente único

**Propósito:** una vista con todo lo que pasó y lo que falta.

**Hoy:** candidato y solicitud separados; sin timeline.

**Cambio:**
- `/candidatos/:id` se convierte en el expediente.
- Timeline de eventos.
- Datos, postulaciones, evaluación, entrevista, informe, documentos, consentimientos.
- Próxima acción.
- Notas internas.
- Acciones por rol.

**Incluye:**
- Cabecera con estado, responsable, SLA.
- Timeline.
- Pestañas o secciones.
- Documentos.
- Comunicaciones.
- Auditoría visible para admin.

**No incluye:**
- Vista 360 de empleado.
- Historial de desempeño.

**Pantallas:** `/candidatos/:id`, `/procesos/:id` (si se separa).

**Datos:** `candidatos`, `postulaciones`, `solicitudes` (proceso), `evaluaciones`, `entrevistas`, `informes`, `documentos`, `eventos_auditoria`.

**Roles:** analista, psicólogo, jefatura (limitado), admin.

**Criterio de aceptación:**
- Un reclutador entiende el estado en menos de 30 segundos.
- La jefatura ve solo lo que le corresponde.
- El candidato no ve notas internas.
- Cada acción queda en el timeline.

**Dependencias:** F07, F09, F10, F11, F16, F15.

---

## F09 · Evaluación psicolaboral

**Propósito:** aplicar la batería correcta y convertir resultados en evidencia.

**Hoy:** una evaluación con fecha, resultado, observaciones y estado.

**Cambio:**
- Batería por perfil.
- Asignación de tests.
- Aplicación online (proveedor integrado o modo simulado para demo).
- Resultados.
- Interpretación del psicólogo.
- Consentimiento específico.
- Retención.

**Incluye:**
- Catálogo de tests.
- Asignación.
- Link de aplicación.
- Estados: asignada, en progreso, completada, interpretada.
- Resultados por test.
- Interpretación.
- Historial.

**No incluye:**
- Tests propios.
- Scoring de video.
- Detección de emociones.
- Baremos propios.

**Pantallas:** `/evaluaciones`, `/evaluaciones/:id`, `/evaluaciones/:id/aplicar` (candidato), `/evaluaciones/:id/resultados`.

**Datos:** `evaluaciones` (extender), `tests`, `evaluacion_tests`, `resultados_tests`, `consentimientos`.

**Roles:** psicólogo (asigna/interpreta), analista (consulta), admin.

**Criterio de aceptación:**
- Sin consentimiento no se aplica.
- Asignar una batería genera link.
- El resultado llega al expediente.
- El psicólogo interpreta y firma.
- El candidato puede ejercer derechos.

**Dependencias:** F04, F08, F18, F15.

---

## F10 · Entrevistas y scorecards

**Propósito:** comparar con el mismo criterio y dejar evidencia.

**Hoy:** solo fecha de entrevista en el planner.

**Cambio:**
- Agenda de entrevistas.
- Kit por cargo.
- Scorecard por competencia.
- Notas.
- Recordatorios.
- No-show.

**Incluye:**
- Disponibilidad.
- Confirmación.
- Modalidad (presencial/video).
- Kit.
- Scorecard.
- Feedback.

**No incluye:**
- Videollamada propia (integrar Teams/Meet).
- Notas automáticas (Después).
- Scoring de video.

**Pantallas:** `/entrevistas`, `/entrevistas/:id`, `/entrevistas/:id/scorecard`.

**Datos:** `entrevistas`, `entrevista_preguntas`, `scorecards`, `scorecard_items`.

**Roles:** psicólogo, jefatura, analista, admin.

**Criterio de aceptación:**
- Agendar requiere disponibilidad.
- El scorecard queda en el expediente.
- La jefatura recibe recordatorio.
- No se avanza sin scorecard.

**Dependencias:** F08, F12, F18.

---

## F11 · Informes

**Propósito:** emitir un informe defendible y una decisión trazable.

**Hoy:** no existe. El “informe” es un documento subido.

**Cambio:**
- Plantilla por cargo/familia.
- Borrador manual o asistido.
- Revisión y aprobación del psicólogo.
- Dos versiones: clínica y cliente.
- PDF con versión.
- Envío controlado.
- Registro de decisión.

**Incluye:**
- Borrador.
- Aprobación.
- PDF.
- Versión.
- Envío.
- Comparador de candidatos (sin ranking automático).

**No incluye:**
- Firma electrónica avanzada (Siguiente).
- Excel cell mapping (M365, Después).
- VTT (M365, Después).

**Pantallas:** `/informes`, `/informes/:id`, `/informes/:id/pdf`.

**Datos:** `informes`, `informe_versiones`, `decisiones`.

**Roles:** psicólogo (crea/aprueba), jefatura (consulta), admin.

**Criterio de aceptación:**
- Sin interpretación no hay informe.
- Sin aprobación no se envía.
- La versión cliente no expone datos clínicos.
- Se puede rastrear quién vio y descargó.

**Dependencias:** F09, F10, F16, F15.

---

## F12 · Comunicaciones

**Propósito:** que nadie tenga que preguntar “¿cómo va?”.

**Hoy:** no hay correo ni notificaciones.

**Cambio:**
- Correo transaccional.
- Plantillas por etapa.
- Confirmaciones, recordatorios, rechazo.
- Preferencias de contacto.
- Registro de mensajes.

**Incluye:**
- Recibido.
- Cambio de etapa.
- Entrevista.
- Rechazo.
- Informe enviado.
- Recordatorio.

**No incluye:**
- WhatsApp/SMS (Siguiente).
- Campañas de nurturing.
- Marketing.

**Pantallas:** `/administracion/plantillas`, `/candidatos/:id/comunicaciones`.

**Datos:** `plantillas_mensaje`, `mensajes`, `notificaciones`.

**Roles:** admin, analista, psicólogo.

**Criterio de aceptación:**
- Cambiar de etapa dispara la comunicación.
- El candidato puede optar por no recibir.
- Los mensajes quedan registrados.
- Un fallo de correo no pierde la postulación.

**Dependencias:** F07, F13, F18.

---

## F13 · Portal del candidato

**Propósito:** que el candidato vea su estado y ejerza sus derechos.

**Hoy:** no existe.

**Cambio:**
- Acceso por link tokenizado o cuenta simple.
- Estado del proceso.
- Documentos.
- Consentimientos.
- Derechos (acceso, rectificación, supresión).
- Comunicaciones.

**Incluye:**
- `/mi-postulacion/:token`
- Estado y timeline.
- Consentimiento.
- Descarga de documentos propios.
- Solicitud de derechos.

**No incluye:**
- Chat con reclutador.
- Reprogramación automática.
- Feedback clínico.

**Pantallas:** `/mi-postulacion`, `/mi-postulacion/consentimiento`, `/mi-postulacion/derechos`.

**Datos:** `postulaciones`, `consentimientos`, `solicitudes_derecho`, `mensajes`.

**Roles:** candidato.

**Criterio de aceptación:**
- El candidato ve su estado sin llamar.
- No ve notas internas.
- Puede ejercer derechos.
- El link expira.

**Dependencias:** F06, F12, F15, F16.

---

## F14 · Dashboard y analítica

**Propósito:** medir el proceso para mejorarlo, no para decorar.

**Hoy:** 4 KPIs en `/panel`; estadísticas con gráficos sin filtros.

**Cambio:**
- Dashboard por rol.
- KPIs accionables.
- Bloque “requiere atención”.
- Filtros.
- Export.
- Métricas de tiempo y SLA.

**Incluye:**
- Requisiciones abiertas.
- Postulaciones pendientes.
- Evaluaciones pendientes.
- Informes pendientes.
- Time-to-hire.
- Time-in-stage.
- Cumplimiento SLA.
- Conversión.
- Fuente.
- Carga por responsable.
- Tendencias.
- Filtros por planta, familia, período, responsable.

**No incluye:**
- BI avanzado.
- Reportes ad hoc.
- Data warehouse.

**Pantallas:** `/panel`, `/estadisticas`.

**Datos:** eventos, procesos, evaluaciones, informes, requisiciones.

**Roles:** admin (todo), jefatura (su área), psicólogo (sus evaluaciones), analista (operación).

**Criterio de aceptación:**
- “¿Dónde se atasca?” en 2 clics.
- Un gerente ve solo su área.
- Los datos cuadran con el expediente.
- Se exporta CSV.

**Dependencias:** F03, F07, F09, F11, F15.

---

## F15 · Auditoría y compliance

**Propósito:** poder demostrar que el proceso fue justo y legal.

**Hoy:** RLS sin políticas, sin auditoría, sin retención, sin derechos.

**Cambio:**
- Audit log inmutable.
- RBAC + RLS.
- Consentimientos versionados.
- Retención por categoría.
- Derechos del titular.
- Política de privacidad.
- Registro de incidentes.

**Incluye:**
- Quién vio/cambió/descargó.
- Consentimiento.
- Retención.
- Purga.
- Export de expediente.
- Solicitudes de derechos.

**No incluye:**
- Certificación ISO/SOC 2.
- DPIA completa (Siguiente).
- DPO externo.

**Pantallas:** `/administracion/auditoria`, `/administracion/retencion`, `/mi-postulacion/derechos`.

**Datos:** `eventos_auditoria`, `consentimientos`, `solicitudes_derecho`, `politicas_retencion`.

**Roles:** admin, auditor (opcional), candidato (derechos).

**Criterio de aceptación:**
- Se puede responder qué datos tiene un candidato.
- Se puede borrar y dejar evidencia.
- Se puede ver quién accedió a un informe.
- Un usuario sin rol clínico no ve datos clínicos.

**Dependencias:** F01, F08, F16.

---

## F16 · Documentos y storage

**Propósito:** guardar y proteger la evidencia.

**Hoy:** SharePoint para archivos, metadatos en Postgres, 3 tipos, sin versiones ni retención.

**Cambio:**
- Retención y versiones.
- URLs firmadas o permisos de SharePoint.
- Categorías.
- Antivirus (si se reciben archivos públicos).
- Auditoría.

**Incluye:**
- CV.
- Descriptor.
- Tests.
- Entrevista.
- Informe.
- Oferta.
- Otros.

**No incluye:**
- Plantillas/cell mapping de M365.
- Firma electrónica.
- Gestión documental corporativa.

**Pantallas:** `/archivos`, `/candidatos/:id/documentos`.

**Datos:** `documentos` (extender), `documento_versiones`, `documento_accesos`.

**Roles:** todos según permiso.

**Criterio de aceptación:**
- Un usuario sin permiso no descarga ni con URL.
- El documento sobrevive a un redeploy.
- La purga elimina el binario y deja evento.
- Se versiona un reemplazo.

**Dependencias:** F01, F15.

---

## F17 · IA

**Propósito:** reducir trabajo repetitivo sin perder control.

**Hoy:** Salmi público e interno con guardrails.

**Cambio:**
- Resumen de CV.
- Brechas vs perfil.
- Preguntas de entrevista.
- Borrador de informe con citas.
- Búsqueda semántica (Después).
- Auditoría de IA.

**Incluye:**
- Botones contextuales en el expediente.
- Panel de resultado.
- Aprobación humana.
- Logs.
- Golden set.

**No incluye:**
- Auto-rechazo.
- Ranking automático.
- Scoring de video.
- Emociones.
- Decisiones.

**Pantallas:** `/candidatos/:id/ia`, `/evaluaciones/:id/informe/ia`, `/asistente`.

**Datos:** `interacciones_ia`, `prompts_version`, `eventos_auditoria`.

**Roles:** analista, psicólogo, admin.

**Criterio de aceptación:**
- 0 fugas de PII.
- 0 recomendaciones de contratación.
- 100% de citas válidas en informe.
- El usuario sabe que es IA.
- Se puede desactivar.

**Dependencias:** F08, F09, F11, F15.

---

## F18 · Integraciones

**Propósito:** conectar el producto sin construir todo.

**Hoy:** API propia; sin integraciones.

**Cambio:**
- Correo.
- Calendario.
- Tests.
- Storage.
- SSO (Siguiente).
- M365 (Después).
- API/webhooks.

**Incluye:**
- Proveedor de correo.
- Google/Microsoft Calendar.
- Proveedor de tests.
- S3/Supabase Storage.
- Webhooks.

**No incluye:**
- Multiposting.
- LinkedIn.
- Background checks.
- Firma electrónica.

**Pantallas:** `/administracion/integraciones`.

**Datos:** `integraciones`, `integracion_eventos`, `outbox`.

**Roles:** admin.

**Criterio de aceptación:**
- Un fallo de correo no pierde datos.
- Un evento de calendario se confirma.
- Un resultado de test llega al expediente.
- El estado de sync es visible.

**Dependencias:** F09, F12, F15.

---

## F19 · Administración

**Propósito:** controlar el sistema sin tocar la base.

**Hoy:** no existe.

**Cambio:**
- Usuarios y roles.
- Catálogos.
- Plantillas.
- Integraciones.
- Auditoría.
- Retención.
- Feature flags.

**Incluye:**
- CRUD de usuarios.
- Asignación de roles.
- Activación/desactivación.
- Configuración.
- Panel de integraciones.
- Panel de auditoría.

**No incluye:**
- Facturación.
- Planes.
- Multi-tenant.

**Pantallas:** `/administracion`, `/administracion/usuarios`, `/administracion/catalogos`, `/administracion/auditoria`, `/administracion/integraciones`.

**Datos:** `usuarios`, `sesiones`, `configuracion`, `eventos_auditoria`.

**Roles:** admin.

**Criterio de aceptación:**
- Se puede crear/desactivar un usuario.
- Se puede cambiar un rol con auditoría.
- Se puede ver el estado de una integración.
- No se puede borrar un catálogo en uso.

**Dependencias:** F01, F02, F15.

---

## F20 · Operación y plataforma

**Propósito:** que el producto funcione cuando algo falla.

**Hoy:** k3s, CI, health checks; sin backups, alertas ni observabilidad completa.

**Cambio:**
- Ambientes local/staging/producción.
- Migraciones.
- Backups y restore.
- Observabilidad.
- Feature flags.
- Runbooks.
- E2E.

**Incluye:**
- Logs con trace ID.
- Métricas.
- Alertas.
- Backup probado.
- Deploy repetible.
- Smoke test.

**No incluye:**
- 24/7.
- Multi-región.
- Certificaciones.

**Pantallas:** no aplica (operación).

**Datos:** logs, métricas, auditoría.

**Roles:** equipo.

**Criterio de aceptación:**
- Restore en menos de 1 hora.
- Caída del LLM no tumba el producto.
- Error 500 con trace ID.
- Deploy repetible.
- E2E en verde.

**Dependencias:** todas.

---

## 8. Matriz de prioridad resumida

| Slice | Features |
|---|---|
| **S0 Fundación** | F01, F02, F15 (base), F19 (base), F20 |
| **S1 Reclutamiento** | F03, F04, F05, F06, F07 |
| **S2 Expediente** | F08, F12, F13, F16 |
| **S3 Evaluación** | F09, F11, F18 (tests/correo) |
| **S4 Entrevista/Decisión** | F10, F14 |
| **S5 Confianza** | F15 (completo), F19 (completo) |
| **S6 IA/M365** | F17, F18 (M365) |

---

## 9. Lo que no está en este catálogo (a propósito)

- Nómina, asistencia, beneficios.
- Bolsa de empleo masiva.
- Base de candidatos.
- Tests propios.
- Video/emoción.
- Background checks.
- App nativa.
- Multi-tenant.
- Facturación.
- Marketplace.
- BI avanzado.
- Oferta/onboarding completo (solo básico si se necesita).

Ver [`12-NO-CONSTRUIR.md`](12-NO-CONSTRUIR.md).
