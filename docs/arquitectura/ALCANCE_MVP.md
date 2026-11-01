# ALCANCE FUNCIONAL — AquaChile (ARQ-01)

Issue: #2. Rama: `docs/arq-01`. Fecha: 2026-10-16.
Responsable: @bulletformyvalentinefan (arquitecto). Revisan: @jereib (datos) y @NicolasIrarrazabal (viabilidad).

> **Nota 2026-11-01:** este documento define el **alcance** (qué debe funcionar), no el estado de implementación. Varias filas siguen pendientes. Para el estado real ver [`SPRINTS.md`](../entregas/SPRINTS.md) y el [Project #4](https://github.com/users/bulletformyvalentinefan/projects/4).

## 1. Decisión

Esto ya no se trata como demo con datos simulados. Todos los apartados deben funcionar de extremo a extremo contra Supabase según los contratos que definan ARQ-02/ARQ-03: lo que la UI anuncia como guardado, aceptado, movido o enviado debe estar persistido y ser verificable tras recargar. Queda prohibido mostrar éxitos ficticios (toast sin operación real, memoria local presentada como persistencia, fixtures presentados como datos conectados).

 Referencias: `docs/frontend/ERS.md §1`, `docs/arquitectura/ARQUITECTURA.md §2`, `docs/arquitectura/FLUJO.md`, `docs/arquitectura/CONTEXTO.md`, `docs/producto-m365/CHECKLIST_ETAPA2.md`, `docs/entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md`.

## 2. Contradicciones resueltas

1. `ERS §1.2–1.3` declara Parcial 2 simulado e integraciones fuera de alcance. Decisión: ese alcance pasa a histórico; el alcance vigente es este documento. ERS no se reescribe en este PR, solo se referencia.
2. `ARQUITECTURA/CONTEXTO` proponen Go + Graph y blobs en SharePoint, pero no hay backend implementado. Decisión: ARQ-02 define la arquitectura de ejecución; hasta entonces rige la regla IA §3.8 (prohibido inventar APIs; sin contrato se usa mock y se documenta como pendiente).
3. `CONTEXTO §3` y `ARQUITECTURA §3–4` reservan blobs a SharePoint, pero el CV debe funcionar ya. Decisión: ARQ-05 resuelve Storage vs SharePoint; ningún documento queda público por defecto.
4. Métricas fijadas en código (755, 508/133/114, timing 2 días). Decisión: pasan a calcularse desde registros reales (DB-06/DEV-07); las constantes quedan solo como referencia histórica PowerBI.
5. Selector libre de roles (`Layout.tsx`) vs confidencialidad MV 16:45 (solo equipo de reclutamiento). Decisión: se reemplaza por sesión real y autorización en servidor (DEV-01/DB-03/ARQ-04).

## 3. Matriz de alcance funcional

| Apartado (ruta) | Debe funcionar contra Supabase | Criterio verificable | Responsable / issues |
|---|---|---|---|
| Postular (`/postular`, pública) | Inserta postulación + CV según ARQ-03/ARQ-05; éxito solo tras confirmación | Registro existe en entorno de pruebas con archivo autorizado; sin CV válido o con fallo remoto no muestra recepción | DEV-03 #17, DB-05 #12 |
| Triaje (`/triaje`) | Aceptar crea una única solicitud + decisión + evento en una transacción; rechazar exige motivo y actor | Doble aceptación crea una sola solicitud; fallo no deja registros parciales | DB-04 #11, DEV-05 #19 |
| Solicitud nueva (`/solicitud/nueva`) | Crea candidato + solicitud + archivos según contrato; valida 12 campos y referidos | Crear y recargar conserva datos y respeta permisos | DEV-04 #18, DB-02 #9 |
| Bandeja (`/bandeja`) | Edición, borrado según política, filtros, paginación y CSV con datos reales | Editar/recargar conserva cambios; error no genera éxito ni auditoría ficticia | DEV-04 #18 |
| Planner (`/planner`, tablero interno) | Persiste movimientos válidos y fechas vía contrato; restringe por rol | Mover y recargar mantiene estado; transición no autorizada es rechazada por servidor | DEV-05 #19, DB-04 #11 |
| Detalle e informe (drawer) | Persiste borrador, notas, competencias, evidencia, categoría y aprobación autorizada | Guardar y recargar recupera la evaluación completa; aprobar exige rol y datos válidos | DEV-06 #20 |
| Archivos (`/archivos`) | Carga/descarga autorizada según ADR ARQ-05; sin blobs públicos por defecto | Usuario no autorizado no descarga aunque conozca la ruta | DEV-06 #20, DB-05 #12, ARQ-05 #6 |
| Inicio y métricas (`/`, `/metricas`) | Conteos, categorías, tendencia y timing calculados desde registros | Cambios en datos de prueba se reflejan; no se muestran 755/2 días por defecto | DEV-07 #21, DB-06 #13 |
| Administración (`/admin`) | Auditoría persistente consultable según permisos; sin administración ficticia | Eventos permanecen tras recargar con actor real | DB-06 #13, DEV-07 #21 |
| Notificaciones | Contrato persistido, filtrado por destinatario, lectura persistente | Estado se mantiene tras recarga y no se filtra entre usuarios | DEV-07 #21, DB-06 #13 |
| Sesión, roles y rutas | Login/logout, rutas internas protegidas, rol desde fuente confiable | Sin sesión no hay acceso interno; manipular el navegador no otorga permisos | DEV-01 #15, DB-03 #10, ARQ-04 #5 |
| Capa de datos | UUID originales de punta a punta; errores visibles sin fallback silencioso a fixtures | Lista vacía sigue vacía; fallo muestra error, no demo aparentando éxito | DEV-02 #16, ARQ-03 #4 |

## 4. Explícitamente fuera (fase futura M365)

Graph Drive, biblioteca SharePoint, sincronización con Planner externo, envío de correo Exchange, Teams/transcripción/Copilot, inyección LLM a celdas Excel, captcha de pago y antivirus. Bloqueantes: sandbox E5, driveId y cuenta de prueba con consentimiento, plantillas anonimizadas por familia, `cell_mapping` validados y fixture de prueba (`docs/producto-m365/CHECKLIST_ETAPA2.md`). No bloquean el alcance funcional salvo decisión explícita de ARQ-01. Identidad (Supabase Auth u otra) la deciden ARQ-02/ARQ-04; Entra ID sigue fuera hasta entonces.

## 5. Gobernanza

Implementa Nico, valida datos Jeremy, aprueba arquitectura el arquitecto (`docs/entregas/REGLAS_DESARROLLO_ASISTIDO_IA.md §1–5`). Un cambio, una prueba; commits semánticos; sin secretos, tokens, PII ni CV reales; cambios de esquema solo con migración revisada y validación en Supabase de pruebas, nunca escrituras de prueba en el proyecto conectado.

## 6. Cierre de ARQ-01

Se considera cumplida cuando esta matriz esté aprobada por el equipo en el PR (`Closes #2`), cada requisito tenga criterio verificable y responsable, y no se prometa ninguna integración no disponible. Desbloquea ARQ-02/04/05/06 y el trabajo DB/DEV que depende de ella.
