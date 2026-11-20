# Evolución del producto — especificación de la siguiente versión

> **Estado:** propuesta de ejecución.
> **Fecha:** 2026-11-10.
> **Equipo:** Vicente Herrera, Nicolás Irarrazabal, Jeremy Ibáñez.
> **Relación con otros documentos:**
> - [`PLAN_PRODUCTO_PROFESIONAL.md`](../producto/PLAN_PRODUCTO_PROFESIONAL.md): visión, tesis, mercado, roadmap largo.
> - [`PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md): integración Microsoft 365.
> - [`ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md): estado técnico vigente.
> - [`ALCANCE_MVP.md`](../arquitectura/ALCANCE_MVP.md): alcance académico anterior.
>
> **Regla:** esta carpeta no promete. Especifica qué se construye, qué se recorta y qué se deja para después. Si un documento contradice el código, manda el código y se actualiza el documento.

---

## 1. Qué es esta carpeta

El plan maestro dice **hacia dónde vamos**. Esta carpeta dice **qué construimos ahora, en qué orden y con qué pantallas, roles y datos**.

La pregunta que responde cada documento:

| Documento | Pregunta que responde |
|---|---|
| [01-ALCANCE.md](01-ALCANCE.md) | ¿Qué mantenemos, qué recortamos y qué agregamos? |
| [02-FEATURES.md](02-FEATURES.md) | ¿Cuál es el catálogo completo de features y su prioridad? |
| [03-PANTALLAS.md](03-PANTALLAS.md) | ¿Qué pantallas existen, cuáles cambian, cuáles se eliminan y cuáles se agregan? |
| [04-ROLES.md](04-ROLES.md) | ¿Qué roles hay y qué puede hacer cada uno? |
| [05-FLUJO.md](05-FLUJO.md) | ¿Cómo fluye un caso de punta a punta y qué estados tiene? |
| [06-PORTAL_PUBLICO.md](06-PORTAL_PUBLICO.md) | ¿Qué cambia en la web pública y en el portal del candidato? |
| [07-DASHBOARD.md](07-DASHBOARD.md) | ¿Qué métricas mostramos y cómo se agrupan? |
| [08-DATOS.md](08-DATOS.md) | ¿Qué tablas, campos y migraciones necesitamos? |
| [09-M365.md](09-M365.md) | ¿Qué de `producto-m365` aplica ahora, qué después y qué no? |
| [10-IA.md](10-IA.md) | ¿Qué IA agregamos, con qué guardrails y qué no hacemos? |
| [11-ROADMAP.md](11-ROADMAP.md) | ¿En qué orden construimos y qué se puede mostrar en cada corte? |
| [12-NO-CONSTRUIR.md](12-NO-CONSTRUIR.md) | ¿Qué no vamos a construir, aunque sea “profesional”? |
| [13-DECISIONES.md](13-DECISIONES.md) | ¿Qué decisiones hay que cerrar antes de codificar? |

---

## 2. La idea en una página

Hoy el producto es un **MVP operativo**: postulación pública, triaje, candidatos, solicitudes, evaluación manual, planner, documentos, dashboard y Salmi. Funciona y está desplegado.

La siguiente versión lo convierte en un **producto profesional de nicho**:

> **El sistema operativo del expediente psicolaboral:** recluta, evalúa, informa y cumple, con IA que asiste y humanos que deciden.

Eso significa:

1. **Un expediente único** en lugar de pantallas separadas de candidato y solicitud.
2. **Requisición y perfil de cargo** antes de publicar.
3. **Portal público y portal del candidato** con estado y consentimiento.
4. **Evaluación psicolaboral** con batería de tests y resultados (integrada, no construida).
5. **Entrevista estructurada** con kit y scorecard.
6. **Informe** con dos versiones, aprobación y PDF.
7. **Dashboard** con tiempo, SLA, conversión y alertas.
8. **Confianza**: auth real, auditoría, storage privado, retención y derechos.
9. **IA** que resume, sugiere y redacta; no decide.
10. **M365** como integración futura, no como dependencia del MVP.

---

## 3. Los recortes que tomamos

Esto es tan importante como lo que agregamos. Para que el producto sea profesional y no un Frankenstein corporativo:

| Se mantiene | Se recorta | Se agrega |
|---|---|---|
| Postulación pública | `/solicitudes/nueva` como pantalla independiente | Requisiciones |
| Triaje | `/solicitudes/:id` como pantalla separada | Perfil de cargo |
| Candidatos | Formulario de evaluación como campo de texto | Expediente único |
| Planner | Dashboard de 4 KPIs como única vista | Portal de empleo |
| Documentos | “Estadísticas” sin filtros ni export | Portal del candidato |
| Salmi | Rol `evaluador` como único rol clínico | Evaluación con batería |
| Roles base | Dependencia de M365 para operar | Entrevistas y scorecards |
| Despliegue k3s | Multi-tenant | Informes y PDF |
| Tests | Facturación y planes | Auditoría y retención |
| | Nómina, asistencia, beneficios | Comunicaciones |
| | Bolsa de empleo masiva | Dashboard accionable |
| | Tests psicométricos propios | IA con evidencia |
| | Scoring de video/emoción | Integraciones locales |

**Lo corporativo no entra.** Si una feature existe solo porque Workday o Buk la tienen, no se construye. Si resuelve el expediente psicolaboral chileno, sí.

---

## 4. Estado actual vs objetivo

| Área | Hoy | Objetivo |
|---|---|---|
| Acceso | Correo sin contraseña | Auth real, roles, sesión |
| Público | Landing + formulario | Portal de empleo + postulación + estado |
| Reclutamiento | Candidato + solicitud | Requisición + perfil + postulación + triaje |
| Evaluación | Registro manual | Batería, resultados, interpretación |
| Entrevista | Fecha en Planner | Agenda, kit, scorecard |
| Informe | Excel M365 manual/IA | Borrador, aprobación, PDF, dos versiones |
| Documentos | SharePoint + metadatos | Retención, versiones y auditoría |
| Dashboard | 4 KPIs + estadísticas | KPIs, SLA, conversión, alertas, filtros |
| IA | Salmi público/interno | Resumen, preguntas, borrador con citas |
| Confianza | RLS sin políticas, sin auditoría | RBAC, auditoría, retención, derechos |
| Integraciones | M365 lectura/escritura | SSO, plantillas/cell mapping y delta |

---

## 5. Principios de esta evolución

1. **Un expediente, una verdad.** Todo cuelga del candidato y su postulación.
2. **Una pantalla, una tarea.** No mezclar triaje, evaluación, entrevista e informe.
3. **El estado siempre visible.** Etapa, responsable, SLA, siguiente acción.
4. **Mobile-first para el candidato, desktop-first para el equipo.**
5. **Integrar antes que construir.** Tests, correo, WhatsApp, storage, identidad.
6. **La IA asiste, no decide.** Sin auto-rechazo, sin ranking automático, sin emociones.
7. **Lo que no se mide, no se mejora.** Pero 5 KPIs accionables valen más que 30 gráficos.
8. **Nada de datos reales sin contrato, consentimiento y retención.**
9. **Cada corte debe ser demostrable.** Si no se puede mostrar en 8 minutos, no es prioridad.
10. **Lo corporativo se integra o se descarta, no se imita.**

---

## 6. Cómo leer según tu rol

| Si eres… | Lee… |
|---|---|
| **Producto / dirección** | README, 01-ALCANCE, 11-ROADMAP, 12-NO-CONSTRUIR |
| **Frontend** | 02-FEATURES, 03-PANTALLAS, 04-ROLES, 06-PORTAL_PUBLICO, 07-DASHBOARD |
| **Backend** | 02-FEATURES, 05-FLUJO, 08-DATOS, 09-M365, 10-IA |
| **Datos / DBA** | 05-FLUJO, 07-DASHBOARD, 08-DATOS |
| **QA** | 02-FEATURES, 03-PANTALLAS, 05-FLUJO, 11-ROADMAP |
| **Docente / jurado** | README, 01-ALCANCE, 11-ROADMAP, 12-NO-CONSTRUIR |
| **RRHH / empresa** | 01-ALCANCE, 05-FLUJO, 06-PORTAL_PUBLICO, 07-DASHBOARD |

---

## 7. Regla de mantenimiento

1. Un tema, un documento. Si algo ya vive en el plan maestro, se enlaza, no se copia.
2. Cada feature tiene un ID (`F01`, `F02`, …) y una prioridad (`Ahora`, `Siguiente`, `Después`, `No`).
3. Cada pantalla tiene una ruta y un estado (`Mantener`, `Cambiar`, `Nueva`, `Eliminar`).
4. Cada tabla nueva tiene migración y criterio de aceptación.
5. Cada decisión abierta se cierra en `13-DECISIONES.md` y se refleja en el código.
6. No se documenta como hecho lo que no está implementado.
