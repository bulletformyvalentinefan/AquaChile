# Solicitud de acceso a Microsoft 365 — AquaChile

> **Estado:** borrador para revisión con TI/Seguridad, RRHH y Legal.
> **Fecha:** 2026-10-26.
> **Objeto:** solicitar acceso acotado al tenant de Microsoft 365 de AquaChile para construir y operar la integración de Reclutamiento y Selección.
> **Documento de arquitectura:** [`PRODUCTO_M365.md`](./PRODUCTO_M365.md).
> **Restricciones técnicas verificadas:** [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md).
> **Regla:** no se solicitan contraseñas, credenciales personales ni permisos globales innecesarios.

## 0. Resumen

La aplicación centraliza la etapa psicolaboral de Reclutamiento y Selección. No reemplaza Planner, SharePoint, Teams ni Exchange: los orquesta para eliminar trabajo manual, mantener trazabilidad y asegurar que solo el evaluador autorizado apruebe y envíe un informe.

Para funcionar necesita:

- Identidad de usuarios con **Entra ID (SSO)**.
- Acceso acotado a **un sitio/biblioteca de SharePoint**.
- Acceso a **un plan de Planner**.
- Acceso a **transcripciones de reuniones de Teams** del equipo de reclutamiento.
- Un **buzón compartido** para enviar correos.
- Un **ambiente de pruebas** separado de producción.

La solicitud está diseñada para empezar en **solo lectura**, luego escribir en un **sandbox** y finalmente operar en producción después de la revisión de seguridad.

## 1. Datos del solicitante

| Campo | Valor |
|---|---|
| Responsable técnico | _(completar)_ |
| Organización proveedora | _(completar)_ |
| Sponsor en AquaChile | _(completar)_ |
| Contacto TI/Seguridad | _(completar)_ |
| Contacto RRHH | _(completar)_ |
| Contacto Legal | _(completar)_ |
| Fecha de solicitud | 2026-10-26 |
| Vigencia propuesta | Piloto de 4–6 semanas, renovable |

## 2. Alcance funcional solicitado

| Función | Ambiente inicial |
|---|---|
| Iniciar sesión con cuenta Microsoft | Sandbox |
| Leer sitio/biblioteca de Reclutamiento | Sandbox |
| Leer plan de Planner de Reclutamiento | Sandbox |
| Crear carpetas y subir CV/descriptor | Sandbox |
| Copiar plantillas Word/Excel | Sandbox |
| Crear/actualizar tareas de Planner | Sandbox |
| Leer transcripciones de reuniones | Sandbox |
| Generar preguntas pre-entrevista (CV + descriptor + pauta) | Sandbox |
| Enviar correos desde buzón compartido | Sandbox |
| Todo lo anterior en producción | Solo tras aprobación |

## 3. Permisos solicitados

Los nombres exactos deben validarse contra la referencia de permisos de Microsoft Graph al momento de implementar.

### 3.1 Identidad

| Permiso | Tipo | Justificación |
|---|---|---|
| `openid` | Delegado | Inicio de sesión SSO |
| `profile` | Delegado | Nombre y datos básicos del usuario |
| `email` | Delegado | Correo del usuario |
| `offline_access` | Delegado | Renovación de sesión, si se usa acceso delegado |
| `User.Read` | Delegado | Leer `GET /me` (perfil del usuario) |

> `openid`, `profile` y `email` son scopes OIDC de la sesión, **no permisos de Graph**. Para `GET /me` se necesita `User.Read` delegado.

### 3.2 SharePoint

| Permiso | Tipo | Justificación |
|---|---|---|
| `Sites.Selected` | Aplicación | Acceso solo al sitio autorizado de Reclutamiento |
| `Files.ReadWrite.All` o `Sites.ReadWrite.All` | Aplicación | Solo si el sandbox demuestra que `Sites.Selected` no cubre crear carpeta/subir/copiar. Se justificará por escrito. |

Configuración adicional:

- Autorización a nivel de sitio para la app.
- Biblioteca dedicada: `Evaluaciones`.
- Sin acceso a otros sitios.
- Sin `Sites.FullControl.All`.
- Validar en sandbox cada operación app-only: crear carpeta, subir, copiar, leer y delta. La documentación por endpoint lista `Files.ReadWrite.All`/`Sites.ReadWrite.All`, no siempre `Sites.Selected`.

### 3.2.1 Excel

| Permiso | Tipo | Justificación |
|---|---|---|
| `Files.ReadWrite` | Delegado | **Obligatorio para escribir rangos de Excel**; la API no acepta app-only |

- La actualización de rangos (`PATCH .../workbook/worksheets/.../range`) solo soporta permisos delegados.
- Si se elige edición server-side del `.xlsx`, no se necesita este permiso para el worker, pero hay que probar que se preserve el formato.
- Si se elige OBO delegado, el flujo se ejecuta en contexto del evaluador.

### 3.3 Planner

| Permiso | Tipo | Justificación |
|---|---|---|
| `Tasks.ReadWrite.All` | Aplicación | Sincronizar tareas de Planner en segundo plano |
| `Tasks.ReadWrite` | Delegado | Alternativa si Seguridad no aprueba el permiso de aplicación |

Nota: `Tasks.ReadWrite.All` es **de todo el tenant**. Si Seguridad no lo aprueba, la alternativa es:

- `Tasks.ReadWrite` delegado para acciones del usuario.
- Power Automate o polling con sesión de usuario para detectar cambios.
- O dejar Planner fuera de la v1 y usar el tablero de la app.

Planner no tiene change notifications en Graph y no hay delta de `plannerTask` en v1.0. El sync será por polling (o Power Automate). Además, Graph no expone planes Premium; verificar la licencia antes de aprobar el acceso.

### 3.4 Teams

| Permiso | Tipo | Justificación |
|---|---|---|
| `OnlineMeetings.Read.All` | Aplicación | Leer detalles de reuniones |
| `OnlineMeetingTranscript.Read.All` | Aplicación | Leer transcripciones y usar `callTranscript: delta` |
| `Calendars.ReadWrite` | Aplicación | Crear el evento de calendario con reunión online (`isOnlineMeeting`) |
| `OnlineMeetings.ReadWrite.All` | Aplicación | Opcional; solo si se crean reuniones sueltas. No usar si se crea evento. |

Configuración adicional:

- ***Application access policy* obligatoria** para limitar el acceso a reuniones y transcripciones de los organizadores de reclutamiento.
- La reunión debe estar asociada a un evento de calendario; `create onlineMeeting` sin evento no sirve para transcripciones.
- Política de transcripción de Teams habilitada para los usuarios participantes.
- Graph API access to transcripts habilitado por el tenant.
- Speaker attribution habilitado si se necesitan nombres; si no, usar formato sin speaker.
- Retención de transcripciones definida por AquaChile.
- Aviso/consentimiento a participantes.

### 3.5 Exchange

| Permiso | Tipo | Justificación |
|---|---|---|
| `Mail.Send` | Aplicación | Enviar informes desde un buzón compartido |

Configuración adicional:

- *Application access policy* para limitar `Mail.Send` al buzón autorizado.
- Buzón propuesto: `seleccion@...` o `reclutamiento@...`.
- Verificar licenciamiento del buzón con TI.

### 3.6 Usuarios (opcional)

| Permiso | Tipo | Justificación |
|---|---|---|
| `User.Read.All` | Aplicación | Resolver nombres y correos de usuarios |

Solo si no alcanza con los claims del token o con los datos ya sincronizados.

### 3.7 Permisos que NO se solicitan por defecto

- `Sites.FullControl.All`
- `Mail.ReadWrite`
- `Directory.ReadWrite.All`
- `User.ReadWrite.All`
- Cualquier permiso de administración global.

`Sites.ReadWrite.All`, `Files.ReadWrite.All` y `OnlineMeetings.ReadWrite.All` solo se pedirán si el sandbox demuestra que `Sites.Selected`/eventos de calendario no cubren la operación, y se justificarán por escrito.

## 4. Recursos y configuración necesarios

| Recurso | Detalle | Quién lo entrega |
|---|---|---|
| Tenant ID | ID del tenant de AquaChile | TI |
| Dominio principal | `aquachile.cl` o el que corresponda | TI |
| Registro de app | Single-tenant en el tenant de AquaChile | TI/Seguridad |
| Consentimiento de administrador | Para permisos de aplicación | Global Admin |
| Sitio SharePoint | Sitio de Reclutamiento | TI/RRHH |
| Biblioteca SharePoint | `Evaluaciones` | TI/RRHH |
| `site_id` / `drive_id` | IDs de Graph | TI |
| Plan de Planner | Plan de Reclutamiento | RRHH |
| `plan_id` / `group_id` | IDs de Graph | RRHH/TI |
| Buckets | 4 estados del flujo | RRHH |
| Buzón compartido | Remitente de informes | TI |
| Application access policy de correo | Limitar `Mail.Send` al buzón | TI |
| Política de transcripciones | Teams | TI |
| Application access policy de Teams | Limitar reuniones/transcripciones a reclutamiento | TI |
| Buzón/calendario del organizador | Crear eventos de Teams | TI/RRHH |
| Usuarios de prueba | Analista, evaluador, jefatura | RRHH |
| Sandbox | Sitio/plan/buzón de prueba | TI |
| Contacto legal | Tratamiento de datos | Legal |

> El Microsoft 365 Developer Program actual exige Visual Studio Professional/Enterprise o programas calificados. Alternativa verificada: un **trial de Microsoft 365 Business (1 mes, con tarjeta)** como tenant de desarrollo nuevo. Checklist de puesta en marcha del trial en [`MOTOR_INFORME_IA.md`](./MOTOR_INFORME_IA.md) §9.

## 5. Modelo de identidad y propiedad

- La app se registra como **single-tenant** en el tenant de AquaChile para el piloto.
- Si el producto se vende a más empresas, se evalúa multi-tenant.
- **AquaChile es dueño del registro de aplicación.**
- El proveedor opera la app, pero no es dueño permanente de la credencial.
- El secreto o certificado se guarda en un vault.
- Rotación de secreto cada 90 días o uso de certificado.
- El proveedor no solicita ni almacena contraseñas de usuarios.
- Los usuarios entran con SSO de Entra ID.

## 6. Separación de ambientes

| Ambiente | Tenant | Datos | Permisos |
|---|---|---|---|
| Desarrollo | Trial **Microsoft 365 Business Premium** (30 días, hasta 25 licencias) | Sintéticos | App de desarrollo; probar Conditional Access/Defender/Purview |
| Sandbox | Tenant de AquaChile | Controlados / anonimizados | App de pruebas, solo sitio/plan de prueba |
| Producción | Tenant de AquaChile | Reales | App de producción, tras aprobación |

Reglas:

- No se usan datos reales en desarrollo.
- No se prueba en producción.
- El sandbox tiene sitio, plan y buzón separados.
- La app de sandbox no puede tocar producción.
- Los secretos son distintos por ambiente.
- **Trial:** Business Premium da Entra ID P1, Defender y Purview; desactivar la renovación automática. Al vencer se borran los datos. Si se mantiene el tenant de práctica, bajar a 1 licencia Business Basic (~USD 7/mes) y confirmar términos con Microsoft.

## 7. Datos, seguridad y cumplimiento

### Datos tratados

- Nombre, correo y CV de postulantes.
- Descriptor del cargo.
- Notas de entrevista.
- Evaluación psicolaboral.
- Transcripciones de reuniones.
- Informes de selección.

Las evaluaciones psicolaborales y las transcripciones pueden contener **datos sensibles**. Requieren acceso restringido, base legal, retención y medidas de seguridad.

### Medidas propuestas

- SSO con Entra ID.
- Roles en Postgres: analista, evaluador, jefatura, admin.
- Acceso a archivos por SharePoint.
- Enlaces sin acceso público.
- Cifrado en tránsito (TLS) y en reposo.
- Secretos en vault.
- Auditoría con actor, fecha y `request-id`.
- Backups y prueba de restauración.
- Registro de accesos y revisiones periódicas.
- Plan de respuesta a incidentes.
- Borrado/anonimización según retención.
- No uso de datos reales en desarrollo.
- **Prompts stateless:** cada llamada al LLM usa solo los documentos y el VTT del `solicitud_id`; sin memoria global entre candidatos.
- **Sin reentrenamiento:** producción con proveedor ZDR o acuerdo comercial. Tiers gratuitos solo con datos sintéticos.
- **RLS por `solicitud_id`/`evaluador_id`** y logs sin transcripción completa ni PII.

### Marco legal

- Ley 19.628 sobre protección de la vida privada.
- Ley 21.719, que entra en vigencia en diciembre de 2026.
- NDA, contrato de tratamiento de datos y anexo de seguridad.
- Revisión de residencia de datos con Legal.
- AquaChile es responsable del tratamiento; el proveedor es encargado.

### Residencia

- SharePoint y Teams quedan en Microsoft 365.
- Postgres puede estar en Supabase (`sa-east-1`) u otra región.
- Si Legal exige Chile, evaluar Azure Database for PostgreSQL u otro proveedor con región en Chile.
- No se asume cumplimiento sin revisión legal.

## 8. Plan de piloto

### Alcance

- 3–5 usuarios: analista, evaluador, jefatura.
- Un sitio/biblioteca de prueba.
- Un plan de Planner de prueba.
- Un buzón de prueba.
- Datos controlados o anonimizados.

### Duración

- 4–6 semanas.
- Semana 1–2: solo lectura.
- Semana 3–4: escritura en sandbox.
- Semana 5–6: evaluación y ajustes.

### Criterios de éxito

- El usuario inicia sesión con Microsoft sin contraseña nueva.
- La app lee correctamente el plan y la biblioteca.
- Crear carpeta + subir CV + copiar plantillas funciona con idempotencia.
- La tarea de Planner se crea y se mantiene sincronizada.
- El asistente pre-entrevista genera 5 brechas + 5 preguntas con CV + descriptor + pauta, sin audio en vivo.
- La reunión se crea como evento de Teams y la transcripción se vincula a la evaluación.
- El informe se prellena con Excel mediante OBO delegado o edición server-side validada, y el evaluador lo aprueba.
- El correo se envía solo al buzón autorizado.
- No hay accesos indebidos ni datos en ambientes incorrectos.
- Los errores de Graph se muestran y se reintentan.

### Fuera de alcance del piloto

- Migración masiva de datos históricos.
- Automatización completa de todas las familias.
- Teams tab en producción.
- LLM en producción sin revisión.
- Integración con Planner Premium si no está disponible.

## 9. Responsabilidades

| Actividad | AquaChile | Proveedor |
|---|---|---|
| Tenant y licencias | Responsable | — |
| Registro de app y consentimiento | Responsable | Apoya |
| Sitio, biblioteca y plan | Responsable | Apoya |
| Buzón compartido | Responsable | Apoya |
| Política de Teams | Responsable | Apoya |
| Seguridad y legal | Responsable | Entrega documentación |
| Desarrollo de la app | — | Responsable |
| Hosting del backend | Acordado | Responsable |
| Postgres | Acordado | Responsable |
| Backups y monitoreo | Acordado | Responsable |
| Soporte y SLA | Acordado | Responsable |
| Incidentes | Conjunto | Conjunto |
| Plan de salida | Conjunto | Conjunto |

## 10. Soporte, continuidad y salida

- Monitoreo de disponibilidad y errores.
- Backups de Postgres con prueba de restauración.
- Archivos respaldados por SharePoint.
- Documentación de operación y runbook.
- Ventana de soporte y canal de contacto.
- Plan de revocación de acceso.
- Exportación de datos al terminar.
- Eliminación de datos del proveedor según contrato.
- Transferencia de propiedad de la app a AquaChile.

## 11. Checklist para TI

- [ ] Confirmar tenant ID y dominio.
- [ ] Confirmar licencias M365 (Planner básico/Premium, Teams, Exchange, SharePoint).
- [ ] Crear o autorizar el registro de app single-tenant.
- [ ] Dar consentimiento de administrador a los permisos acordados.
- [ ] Autorizar `Sites.Selected` sobre el sitio de Reclutamiento.
- [ ] Entregar `site_id` y `drive_id`.
- [ ] Entregar `plan_id`, `group_id` y buckets.
- [ ] Confirmar buzón compartido y aplicar *application access policy*.
- [ ] Confirmar política de transcripciones de Teams.
- [ ] Crear usuarios de prueba.
- [ ] Crear sitio/plan/buzón de sandbox.
- [ ] Revisar Conditional Access y PIM.
- [ ] Revisar retención y residencia con Legal.
- [ ] Aprobar el plan de piloto.
- [ ] Definir contacto de escalamiento.

## 12. Aprobaciones

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| TI / Seguridad | | | |
| Recursos Humanos | | | |
| Legal | | | |
| Proveedor | | | |

## Apéndice A — Flujo de datos

```
Usuario
  │ SSO Entra ID
  ▼
App React ──► API Go ──► Postgres (negocio, auditoría, outbox)
                 │
                 ├──► Graph SharePoint (carpetas, CV, Word, Excel)
                 ├──► Graph Planner (tareas, estados)
                 ├──► Graph Teams (reuniones, transcripciones)
                 └──► Graph Exchange (correo)

Worker Go ──► outbox, polling Planner, delta SharePoint,
              transcripciones, reintentos
```

## Apéndice B — Endpoints de Graph previstos

Validar versión y permisos al momento de implementar.

| Operación | Endpoint |
|---|---|
| Sitio | `GET /sites/{site-id}` |
| Biblioteca | `GET /sites/{site-id}/drives` |
| Listar carpeta | `GET /drives/{drive-id}/root:/{path}:/children` |
| Crear carpeta | `POST /drives/{drive-id}/root/children` |
| Subir archivo | `PUT /drives/{drive-id}/items/{parent}:/{name}:/content` |
| Upload session | `POST /drives/{drive-id}/items/{parent}:/{name}:/createUploadSession` |
| Copiar plantilla | `POST /drives/{drive-id}/items/{item-id}/copy` |
| Leer Excel | `GET /drives/{drive-id}/items/{item-id}/workbook/worksheets/{sheet}/range(...)` |
| Actualizar Excel | `PATCH .../range` — **solo delegado `Files.ReadWrite`** |
| Delta SharePoint | `GET /drives/{drive-id}/root/delta` |
| Planes | `GET /groups/{group-id}/planner/plans` |
| Tareas | `GET /planner/plans/{plan-id}/tasks` |
| Crear tarea | `POST /planner/tasks` |
| Actualizar tarea | `PATCH /planner/tasks/{task-id}` con `If-Match` |
| Crear reunión Teams | `POST /users/{user-id}/events` con `isOnlineMeeting: true` |
| Reunión | `GET /users/{user-id}/onlineMeetings/{meeting-id}` |
| Transcripciones | `GET /users/{user-id}/onlineMeetings/{meeting-id}/transcripts` |
| Delta transcripciones | `GET /users/{user-id}/onlineMeetings/getAllTranscripts(meetingOrganizerUserId='...')/delta` |
| Contenido de transcripción | `GET /users/{user-id}/onlineMeetings/{meeting-id}/transcripts/{transcript-id}/content` |
| Enviar correo | `POST /users/{sender}/sendMail` |

## Apéndice C — Referencias

- [Microsoft Graph — Permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)
- [Microsoft Graph — Planner overview](https://learn.microsoft.com/en-us/graph/api/resources/planner-overview)
- [Microsoft Graph — SharePoint](https://learn.microsoft.com/en-us/graph/api/resources/sharepoint)
- [Microsoft Graph — Teams transcripts](https://learn.microsoft.com/en-us/graph/api/resources/calltranscript)
- [Microsoft Graph — Change notifications](https://learn.microsoft.com/en-us/graph/change-notifications-overview)
- [Microsoft Graph — Excel update range](https://learn.microsoft.com/en-us/graph/api/range-update)
- [Microsoft Graph — Create event](https://learn.microsoft.com/en-us/graph/api/user-post-events)
- [Microsoft 365 Developer Program](https://developer.microsoft.com/microsoft-365/dev-program)
- [`PRODUCTO_M365.md`](./PRODUCTO_M365.md)
- [`M365_REFERENCIA_TECNICA.md`](./M365_REFERENCIA_TECNICA.md)
