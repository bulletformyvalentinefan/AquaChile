# Plan maestro de producto — Evaluación psicolaboral profesional

> **Estado:** propuesta para ejecución.
> **Fecha:** 2026-11-10.
> **Equipo:** Vicente Herrera, Nicolás Irarrazabal, Jeremy Ibáñez.
> **Audiencia:** equipo, docentes, RRHH, TI y seguridad.
> **Relación con otros documentos:** complementa [`ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md), [`ALCANCE_MVP.md`](../arquitectura/ALCANCE_MVP.md), [`PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md) y [`MOTOR_INFORME_IA.md`](../producto-m365/MOTOR_INFORME_IA.md). No los reemplaza: define la mirada de producto que ordena todo lo demás.
> **Ejecución:** la especificación de features, pantallas, roles, datos y roadmap está en [`docs/evolucion/README.md`](../evolucion/README.md).
> **Regla de honestidad:** este documento distingue explícitamente entre lo implementado, lo parcial y lo planificado. Nada de lo que aquí se describe como futuro debe presentarse como si ya existiera.

**Versión:** 1.0 · **Última actualización:** 2026-11-10.

## Contenido

- [0. Resumen ejecutivo](#0-resumen-ejecutivo)
- [1. El problema y la oportunidad](#1-el-problema-y-la-oportunidad)
- [2. Qué significa “producto profesional” para un equipo de 3](#2-qué-significa-producto-profesional-para-un-equipo-de-3)
- [3. Posicionamiento y propuesta de valor](#3-posicionamiento-y-propuesta-de-valor)
- [4. Personas y trabajos por hacer](#4-personas-y-trabajos-por-hacer)
- [5. Flujo objetivo end-to-end](#5-flujo-objetivo-end-to-end)
- [6. Especificación funcional por módulo](#6-especificación-funcional-por-módulo)
- [7. Modelo de datos conceptual](#7-modelo-de-datos-conceptual)
- [8. UX/UI](#8-uxui)
- [9. Estrategia de IA](#9-estrategia-de-ia)
- [10. Seguridad, privacidad y compliance](#10-seguridad-privacidad-y-compliance)
- [11. Arquitectura técnica](#11-arquitectura-técnica)
- [12. Roadmap por fases](#12-roadmap-por-fases)
- [13. Qué no construir](#13-qué-no-construir)
- [14. Métricas](#14-métricas)
- [15. Modelo operativo para 3 personas](#15-modelo-operativo-para-3-personas)
- [16. Estrategia para ganar el desafío](#16-estrategia-para-ganar-el-desafío)
- [17. Riesgos y mitigaciones](#17-riesgos-y-mitigaciones)
- [18. Decisiones abiertas](#18-decisiones-abiertas)
- [19. Anexos](#19-anexos)
- [20. Cómo se usa este documento](#20-cómo-se-usa-este-documento)

---

## 0. Resumen ejecutivo

### 0.1 La tesis

El mercado está lleno de ATS genéricos y de plataformas de tests psicológicos. Casi nadie cubre **el proceso completo de evaluación psicolaboral**:

- la requisición y el perfil de cargo;
- la postulación de bajo roce;
- la batería de pruebas correcta para cada cargo;
- la entrevista estructurada;
- el informe con evidencia;
- la decisión defendible;
- la retención y el consentimiento;
- la analítica del proceso.

Nuestro producto no debe ser “otro ATS con chatbot”. Debe ser **el sistema operativo del expediente psicolaboral**: un lugar donde el candidato postula, el psicólogo evalúa, la jefatura decide y RRHH puede demostrar que el proceso fue justo, trazable y conforme a la ley.

### 0.2 Qué cambia con esta mirada

| Antes (MVP) | Ahora (producto profesional) |
|---|---|
| Pantallas y módulos sueltos | Un expediente único con estado, evidencia y responsable |
| Evaluación como campo de texto | Batería de pruebas, resultados, interpretación e informe |
| Documentos en `bytea` | SharePoint con metadatos en Postgres, versiones y retención |
| Sesión por correo | Identidad real, SSO, RBAC y auditoría |
| Métricas de dashboard | KPIs de proceso, SLA, conversión, fuente y calidad |
| Asistente lateral | IA integrada al expediente, con evidencia y aprobación humana |
| Demo académica | Producto de nicho, con piloto y modelo de adopción |

### 0.3 Qué no vamos a hacer

No vamos a construir un Workday, un Buk ni un TestGorilla. No vamos a vender nómina, ni una bolsa de empleo, ni tests psicométricos propios, ni scoring de video. Vamos a **orquestar** esas piezas y quedarnos con la capa que hoy nadie resuelve bien: el expediente psicolaboral chileno, con IA gobernada.

### 0.4 La apuesta

Si el equipo ejecuta este plan, en 9–12 meses puede tener un producto que:

1. Se vea y se sienta como software profesional, no como proyecto de título.
2. Resuelva un problema real de RRHH en Chile, con cumplimiento legal.
3. Sea demostrable de punta a punta en 8 minutos.
4. Tenga una ventaja defendible: dominio psicolaboral + IA gobernada + integración local.
5. Pueda pilotearse con una empresa real sin exponer datos personales.

---

## 1. El problema y la oportunidad

### 1.1 El proceso actual (AS-IS)

En una empresa como AquaChile, el proceso de evaluación psicolaboral suele vivir así:

1. La jefatura pide una evaluación por correo, WhatsApp o verbalmente.
2. RRHH arma un Microsoft Forms.
3. El candidato responde; el CV llega a una carpeta o a un correo.
4. Alguien copia los datos a Excel.
5. Se agenda la entrevista por correo.
6. El psicólogo aplica pruebas, a veces en papel, a veces online.
7. El informe se escribe en Word.
8. Se envía por correo al analista o a la jefatura.
9. El estado se mueve en Planner o en un Excel aparte.
10. Power BI muestra indicadores que nadie actualiza a tiempo.

**Consecuencias:**

- Datos duplicados y contradictorios.
- Candidatos que no saben en qué va su proceso.
- Jefaturas que preguntan por correo “¿cómo va?”.
- Psicólogos que copian y pegan entre Word, Excel y correo.
- Informes que circulan sin control de acceso.
- Imposibilidad de demostrar que el proceso fue uniforme.
- Riesgo legal por datos sensibles, retención y consentimiento.
- Métricas que miden lo que se alcanzó a registrar, no lo que pasa.

### 1.2 Los actores y sus dolores

| Actor | Lo que necesita | Lo que le duele hoy | Lo que valora |
|---|---|---|---|
| **Candidato** | Postular rápido, saber el estado, entender qué se le evalúa | Formularios largos, silencio, pruebas sin contexto | Transparencia, rapidez, trato humano |
| **Analista / reclutador** | Orden, menos correos, triaje rápido | Datos dispersos, candidatos duplicados, jefaturas impacientes | Menos trabajo manual, visibilidad |
| **Psicólogo / evaluador** | Aplicar la batería correcta, interpretar, informar | Pruebas sueltas, informes manuales, datos en correos | Herramientas que reduzcan el trabajo repetitivo |
| **Jefatura** | Ver avance, decidir con evidencia | No sabe en qué va, recibe informes incompletos | Claridad, evidencia, rapidez |
| **RRHH / líder de personas** | Cumplir, medir, escalar | Riesgo legal, falta de datos, procesos distintos por planta | Control, analítica, defensa del proceso |
| **TI / seguridad** | Identidad, accesos, datos, integraciones | Herramientas que no cumplen, sombras de datos | SSO, auditoría, retención, mínimo privilegio |

### 1.3 El espacio vacío

| Lo que ofrece el mercado | Lo que falta |
|---|---|
| ATS global: pipeline, scorecards, analítica, integraciones | No entiende evaluación psicolaboral, ni normas chilenas, ni informes clínicos |
| Suite HR chilena: nómina, asistencia, selección, onboarding | La selección es un módulo secundario; la evaluación es superficial |
| Plataforma de tests: baterías, scoring, informes | No gestiona el expediente completo ni la relación con la jefatura |
| IA de reclutamiento: screening, notas, resumen | No resuelve consentimiento, retención, sesgo ni evidencia |
| Consultoras de evaluación: servicio humano | No dejan un sistema operativo; el conocimiento queda en personas |

**La oportunidad:** ser el **sistema de registro del expediente psicolaboral**, integrando tests, entrevista, informe, cumplimiento y analítica. Ese espacio no está bien ocupado en Chile ni en LATAM.

### 1.4 Por qué ahora

1. **Ley 21.719:** entra en vigencia el 1 de diciembre de 2026 (con un proyecto en trámite para postergarla a 2027). Exige consentimiento, finalidad, retención, derechos del titular y seguridad. Las empresas van a necesitar herramientas que lo resuelvan.
2. **IA madura:** los modelos permiten resumir, redactar y citar evidencia a bajo costo. Pero la regulación (EU AI Act, NYC LL 144) empuja hacia human oversight y explicabilidad.
3. **Candidatos más exigentes:** mobile-first, WhatsApp, transparencia. El formulario largo y el silencio ya no son aceptables.
4. **Consolidación de suites:** las empresas chilenas ya usan Buk, Talana o Rankmi para nómina; no quieren otro monstruo. Quieren una capa especializada que se integre.
5. **Costo de construir:** un equipo de 3 personas puede construir un producto de nicho creíble con servicios administrados, sin infraestructura propia.

---

## 2. Qué significa “producto profesional” para un equipo de 3

### 2.1 Los 10 criterios

Un producto profesional no es el que tiene más features. Es el que cumple estos 10:

| # | Criterio | Cómo se ve |
|---|---|---|
| 1 | **Confianza** | Identidad real, permisos, auditoría, retención, backups |
| 2 | **Evidencia** | Cada decisión tiene datos, documentos y responsable |
| 3 | **Comunicación** | El candidato y la jefatura saben qué pasa sin preguntar |
| 4 | **Cumplimiento** | Consentimiento, finalidad, derechos, datos sensibles |
| 5 | **Consistencia** | Mismo proceso, mismas preguntas, mismos criterios por cargo |
| 6 | **Trazabilidad** | Historial inmutable de estados, accesos y cambios |
| 7 | **Usabilidad** | Un reclutador nuevo lo entiende en 10 minutos |
| 8 | **Rendimiento** | Respuestas rápidas, sin estados de carga eternos |
| 9 | **Operación** | Se despliega, se monitorea, se recupera |
| 10 | **Sostenibilidad** | El equipo puede mantenerlo sin morir en el intento |

### 2.2 Principios de producto

1. **Un expediente, una verdad.** Todo cuelga del candidato y de su postulación.
2. **El estado siempre es visible.** Cada pantalla responde: ¿en qué va?, ¿quién es el responsable?, ¿qué falta?
3. **La siguiente acción es obvia.** Nunca dejar al usuario en un callejón sin salida.
4. **La IA asiste, no decide.** Ninguna recomendación de contratación, ningún ranking automático.
5. **La evidencia manda.** Un informe sin fuente es una opinión.
6. **El candidato es un usuario, no un registro.** Tiene portal, consentimiento y derechos.
7. **Lo que no se mide, no se mejora.** Pero medir no es llenar de gráficos.
8. **Mobile-first para el candidato, desktop-first para el equipo.**
9. **Integrar antes que construir.** Tests, correo, WhatsApp, almacenamiento, identidad.
10. **Datos ficticios hasta que exista un piloto con contrato y consentimiento.**

### 2.3 Qué NO es profesional en nuestro contexto

- Tener 40 pantallas y ninguna completa.
- Un dashboard bonito con datos que no se actualizan.
- Un chatbot que responde cualquier cosa sin guardrails.
- Un “modo demo” que se confunde con producción.
- Prometer integraciones que no existen.
- Guardar CVs reales sin consentimiento ni retención.
- Depender de que el equipo esté despierto para que el sistema funcione.

---

## 3. Posicionamiento y propuesta de valor

### 3.1 Una frase

> **“El expediente psicolaboral completo: recluta, evalúa, informa y cumple, con IA que asiste y humanos que deciden.”**

### 3.2 Pitch de 30 segundos

> “Hoy la evaluación psicolaboral vive entre Forms, correo, Excel, Word y Planner. Nosotros la convertimos en un expediente único: el candidato postula desde el móvil, el psicólogo aplica la batería correcta, la jefatura ve el avance, el informe sale con evidencia y todo queda auditado. La IA resume, sugiere y redacta, pero no decide. Es un producto para empresas chilenas que necesitan rapidez sin perder cumplimiento.”

### 3.3 Segmento inicial

| Segmento | Por qué | Prioridad |
|---|---|---|
| **Empresas salmoneras, agroindustriales y de producción con múltiples plantas** | Alto volumen operativo, evaluación psicolaboral frecuente, jefaturas distribuidas, dolor real | P0 |
| **Empresas chilenas de 500–10.000 empleados con equipo de RRHH pequeño** | No justifican un Workday, pero necesitan orden y cumplimiento | P0 |
| **Consultoras de selección y psicólogos independientes** | Manejan varios clientes y necesitan un sistema | P1 |
| **Empresas LATAM con procesos similares** | Mercado más grande, pero requiere localización | P2 |

### 3.4 Alternativas y diferenciación

| Alternativa | Qué hace bien | Por qué no basta |
|---|---|---|
| **Excel + Forms + Planner** | Barato, conocido | Sin trazabilidad, sin permisos, sin retención, sin evidencia |
| **Buk / Talana / Rankmi** | Nómina, asistencia, onboarding | Selección superficial; evaluación psicolaboral no es el centro |
| **Evaluar / Kokoro / Genomawork** | Tests, scoring, informes | No gestionan el expediente completo ni la relación con la jefatura |
| **Greenhouse / Workday** | ATS potente, analítica | Caros, en inglés, sin foco psicolaboral chileno |
| **Consultora externa** | Expertise humano | No deja sistema, el conocimiento se va con la persona |

**Nuestra diferencia:**

1. **Profundidad psicolaboral:** el objeto central es la evaluación, no la vacante.
2. **Cumplimiento chileno:** consentimiento, retención, derechos, datos sensibles.
3. **IA gobernada:** guardrails, PII, prompt injection, HITL, auditoría.
4. **Operación real:** desplegado, no un mock.
5. **Integración local:** tests chilenos, WhatsApp, Microsoft 365.

### 3.5 El foso (moat)

- **Modelo de datos del expediente:** difícil de copiar bien; requiere entender el dominio.
- **Reglas de cumplimiento:** empaquetadas, auditables, actualizables.
- **Integraciones locales:** proveedor de tests, WhatsApp, M365.
- **Confianza:** auditoría, informes, casos de uso.
- **UX:** simple para un equipo pequeño; los grandes no pueden simplificar sin romper enterprise.

---

## 4. Personas y trabajos por hacer

### 4.1 Personas

| Persona | Rol | Objetivo | Dolor | Éxito |
|---|---|---|---|---|
| **Camila, candidata operativa** | Postulante | Postular desde el móvil y saber si avanzó | Formulario largo, silencio, pruebas sin contexto | Postula en 3 minutos y recibe estado |
| **Andrés, analista** | Reclutador | Triar rápido y mantener el proceso ordenado | Correos, Excel, candidatos duplicados | Bandeja clara, menos copiar/pegar |
| **Paula, psicóloga** | Evaluadora | Aplicar la batería correcta e informar bien | Tests sueltos, Word, correos | Un flujo que le ahorra horas |
| **Rodrigo, jefe de planta** | Hiring manager | Cubrir la vacante con la persona correcta | No sabe en qué va, informes incompletos | Ve avance y evidencia |
| **Carolina, jefa de RRHH** | Dueña del proceso | Cumplir, medir, escalar | Riesgo legal, falta de datos | Control y analítica |
| **Felipe, TI/Seguridad** | Guardián | Que no haya sombras de datos | Herramientas que no cumplen | SSO, auditoría, retención |

### 4.2 Jobs-to-be-done

1. **Cuando necesito cubrir una vacante,** quiero crear una requisición y saber quién la aprueba, para no empezar a reclutar sin presupuesto.
2. **Cuando un candidato postula,** quiero capturarlo sin fricción y con consentimiento, para no perder talento ni incurrir en riesgos.
3. **Cuando reviso postulaciones,** quiero ver un resumen y decidir rápido, para no leer 200 CVs.
4. **Cuando evalúo a un candidato,** quiero aplicar la batería correcta y registrar evidencia, para emitir un informe defendible.
5. **Cuando entrevisto,** quiero un kit y un scorecard, para comparar con el mismo criterio.
6. **Cuando decido,** quiero ver la evidencia junta, para no depender de la memoria.
7. **Cuando informo,** quiero generar un PDF aprobado y confidencial, para enviarlo sin riesgo.
8. **Cuando la jefatura pregunta,** quiero que vea el estado sin escribirme.
9. **Cuando llega una auditoría o un candidato ejerce sus derechos,** quiero responder con datos y logs.
10. **Cuando termina el proceso,** quiero medir tiempo, conversión, fuente y calidad.

---

## 5. Flujo objetivo end-to-end

Este es el corazón del producto. Cada etapa tiene actor, entrada, salida, estado, control y métrica.

### 5.1 Vista general

```mermaid
flowchart LR
  A[Requisición] --> B[Aprobación]
  B --> C[Perfil y criterios]
  C --> D[Publicación]
  D --> E[Postulación]
  E --> F[Triaje]
  F --> G[Evaluación]
  G --> H[Entrevista]
  H --> I[Decisión]
  I --> J[Informe]
  J --> K[Oferta]
  K --> L[Onboarding]
  L --> M[Post-hire]
```

### 5.2 Etapas en detalle

#### Etapa 0 · Configuración

- **Actor:** admin / RRHH.
- **Acciones:** cargar familias de cargo, plantas, cargos, perfiles, baterías de tests, plantillas de correo, feriados, SLA.
- **Salida:** catálogos versionados.
- **Control:** cambios auditados; no se borra un catálogo en uso, se desactiva.

#### Etapa 1 · Requisición

- **Trigger:** la jefatura necesita cubrir una vacante.
- **Actor:** jefatura + RRHH.
- **Entrada:** cargo, familia, planta, cantidad, fecha requerida, motivo (reemplazo/crecimiento), presupuesto, descriptor.
- **Acciones:** crear requisición, adjuntar descriptor, definir prioridad, asignar analista.
- **Salida:** requisición en `borrador` o `pendiente_aprobación`.
- **Control:** no se publica sin aprobación.
- **Métrica:** tiempo desde solicitud hasta aprobación.

#### Etapa 2 · Aprobación

- **Actor:** jefatura de área / RRHH / finanzas (según monto).
- **Acciones:** aprobar, rechazar o devolver con comentario.
- **Salida:** requisición `aprobada` con headcount y presupuesto.
- **Control:** flujo de aprobación por monto y área; auditoría.
- **Edge case:** aprobación parcial (menos headcount); se registra.

#### Etapa 3 · Perfil y criterios

- **Actor:** RRHH + psicólogo.
- **Acciones:** definir competencias, nivel requerido, batería, preguntas de entrevista, criterios de decisión.
- **Salida:** perfil versionado y aprobado.
- **Control:** no se evalúa sin perfil; cambios de perfil se versionan.
- **Métrica:** % de vacantes con perfil completo.

#### Etapa 4 · Publicación

- **Actor:** analista.
- **Acciones:** crear job posting, publicar en career site, portales, WhatsApp/QR, referidos.
- **Salida:** postulaciones entrantes con fuente.
- **Control:** texto aprobado; no se publican datos internos.
- **Métrica:** postulaciones por fuente, conversión por canal.

#### Etapa 5 · Postulación

- **Actor:** candidato.
- **Entrada:** datos mínimos, CV, consentimiento, knockout questions.
- **Acciones:** formulario mobile-first, autocompletado, guardar y continuar, confirmación.
- **Salida:** postulación `recibida`, expediente creado.
- **Control:** consentimiento explícito; honeypot/rate limit; validación server-side.
- **Métrica:** tasa de finalización, tiempo de postulación, abandono.

#### Etapa 6 · Triaje

- **Actor:** analista.
- **Acciones:** revisar CV, resumen IA, knockout, decidir aceptar/rechazar, asignar responsable.
- **Salida:** postulación `aceptada` → candidato + solicitud; o `rechazada` con motivo.
- **Control:** revisión humana; no auto-rechazo por IA.
- **Métrica:** tiempo de triaje, % aceptadas, motivos de rechazo.

#### Etapa 7 · Evaluación psicolaboral

- **Actor:** psicólogo.
- **Acciones:** asignar batería, enviar link, verificar consentimiento, monitorear aplicación, recibir resultados, interpretar.
- **Salida:** resultados + interpretación + insumo de informe.
- **Control:** consentimiento específico; integridad; acceso restringido; retención.
- **Métrica:** tiempo de aplicación, tasa de completitud, tiempo de interpretación.

#### Etapa 8 · Entrevista

- **Actor:** psicólogo / jefatura.
- **Acciones:** agendar, enviar kit, entrevistar, completar scorecard.
- **Salida:** evidencia estructurada.
- **Control:** mismas preguntas por cargo; scorecard obligatorio; auditoría.
- **Métrica:** tiempo de agenda, no-show, tiempo de feedback.

#### Etapa 9 · Decisión

- **Actor:** comité (RRHH + psicólogo + jefatura).
- **Acciones:** revisar expediente, comparar candidatos, decidir, registrar fundamento.
- **Salida:** decisión `recomendado` / `recomendado con observaciones` / `no recomendado`.
- **Control:** HITL; no ranking automático; fundamento obligatorio.
- **Métrica:** tiempo de decisión, % de decisiones con evidencia completa.

#### Etapa 10 · Informe

- **Actor:** psicólogo.
- **Acciones:** generar borrador, revisar, aprobar, emitir PDF, enviar.
- **Salida:** informe versionado, con dos vistas: clínica y cliente.
- **Control:** aprobación; acceso por rol; sello de versión; retención.
- **Métrica:** tiempo de informe, % aprobados sin retrabajo.

#### Etapa 11 · Oferta

- **Actor:** RRHH.
- **Acciones:** plantilla, aprobación, firma, registro.
- **Salida:** oferta `enviada` / `aceptada` / `rechazada`.
- **Control:** aprobación por monto; firma electrónica; auditoría.
- **Métrica:** tasa de aceptación, tiempo de oferta.

#### Etapa 12 · Onboarding

- **Actor:** RRHH + jefatura.
- **Acciones:** tareas, documentos, accesos, inducción.
- **Salida:** ingreso completado.
- **Control:** checklist; handoff a HRIS.
- **Métrica:** tiempo de onboarding, completitud.

#### Etapa 13 · Post-hire

- **Actor:** RRHH.
- **Acciones:** encuesta, evaluación de calidad de hire, seguimiento de permanencia.
- **Salida:** métricas de calidad.
- **Control:** anonimato; consentimiento.
- **Métrica:** quality of hire, retención a 3/6/12 meses.

### 5.3 Capas transversales

| Capa | Qué resuelve | Dónde vive |
|---|---|---|
| **Expediente** | Línea de tiempo única del candidato | M06 |
| **Comunicaciones** | Correo, WhatsApp, plantillas, portal | M12 |
| **Documentos** | CV, descriptor, tests, informes, ofertas | M11 |
| **Auditoría** | Quién hizo qué, cuándo, desde dónde | M14 |
| **IA** | Resumen, preguntas, borrador, FAQ | M15 |
| **Analítica** | KPIs, SLA, conversión, calidad | M13 |
| **Integraciones** | Tests, correo, calendario, M365 | M16 |

### 5.4 Reglas de negocio transversales

1. Una postulación siempre pertenece a una requisición y a un candidato.
2. Un candidato puede tener varias postulaciones; no se duplica por correo.
3. No se evalúa sin consentimiento vigente.
4. No se emite informe sin interpretación registrada.
5. No se cierra una evaluación sin resultado y fundamento.
6. No se descarga un documento sin permiso y sin registro.
7. No se borra un dato con historial: se anonimiza o se marca para purga.
8. No se mueve una etapa sin validar la transición y el rol.
9. No se envía una comunicación sin plantilla aprobada.
10. No se usa IA para decidir, rankear o inferir atributos sensibles.

---

## 6. Especificación funcional por módulo

Cada módulo tiene propósito, alcance, reglas, criterio de aceptación y prioridad. Las prioridades son:

- **P0:** sin esto no hay producto profesional.
- **P1:** paridad competitiva.
- **P2:** diferenciación.
- **NUNCA:** fuera de alcance.

### M01 · Identidad y acceso

**Propósito:** que cada persona sea quien dice ser y vea solo lo que le corresponde.

**Must-have:**
- Login con correo/contraseña o SSO (Microsoft/Google).
- MFA opcional.
- Sesión con expiración y refresh.
- Roles: admin, analista, evaluador, jefatura, psicólogo, hiring manager, candidato.
- Permisos por recurso y etapa.
- Recuperación de acceso.
- Bloqueo por intentos.

**Reglas:**
- El rol se resuelve en servidor, nunca desde el navegador.
- Un hiring manager solo ve sus requisiciones.
- Un psicólogo solo ve las evaluaciones asignadas.
- Un candidato solo ve su expediente.
- Admin no puede leer datos clínicos si no tiene rol clínico.

**Criterio de aceptación:**
- Sin sesión, toda ruta interna redirige.
- Manipular el frontend no otorga permisos.
- Cada acceso a dato sensible queda auditado.
- Un usuario desactivado no puede entrar.

**Prioridad:** P0.

**Estado actual:** sesión demo por correo, sin contraseña. **No cumple.**

### M02 · Organización y catálogos

**Propósito:** modelar la empresa real: plantas, familias, cargos, perfiles, feriados, SLA.

**Must-have:**
- Organización y unidades.
- Plantas/ubicaciones.
- Familias de cargo.
- Cargos y descriptores.
- Perfiles de cargo versionados.
- Baterías de tests por perfil.
- Plantillas de correo.
- Feriados y zonas horarias.
- Catálogos configurables sin deploy.

**Reglas:**
- Un catálogo en uso no se borra; se desactiva.
- Un perfil nuevo no cambia evaluaciones pasadas.
- Los cambios se auditan.

**Criterio de aceptación:**
- Se puede crear una planta y usarla en una requisición.
- Cambiar un perfil no altera informes históricos.
- Un admin puede ver el historial de cambios.

**Prioridad:** P0.

**Estado actual:** familias hardcodeadas; no hay plantas ni perfiles. **Parcial.**

### M03 · Requisiciones y perfiles

**Propósito:** que ninguna vacante empiece sin aprobación, criterios y responsable.

**Must-have:**
- Crear requisición.
- Adjuntar descriptor.
- Flujo de aprobación.
- Headcount y presupuesto.
- Prioridad y fecha requerida.
- Asignación de analista.
- Estado: borrador, pendiente, aprobada, publicada, cerrada, cancelada.
- Historial de cambios.

**Reglas:**
- No se publica sin aprobación.
- No se crea solicitud sin requisición.
- Cambios de headcount requieren nueva aprobación.

**Criterio de aceptación:**
- Una requisición aprobada genera una vacante publicable.
- Un rechazo queda con motivo y actor.
- Una requisición cerrada no acepta postulaciones.

**Prioridad:** P0.

**Estado actual:** no existe. **Falta.**

### M04 · Publicación y portal de empleo

**Propósito:** atraer candidatos con bajo roce y medir la fuente.

**Must-have:**
- Career site con marca.
- Listado de vacantes.
- Formulario mobile-first.
- Multiposting o integración con portales.
- QR y link corto.
- WhatsApp/apply.
- Referidos.
- SEO básico.
- Fuente de cada postulación.

**Reglas:**
- No se publican datos internos.
- La vacante cerrada se despublica.
- El formulario no pide datos innecesarios.

**Criterio de aceptación:**
- Un candidato puede postular desde el móvil en menos de 3 minutos.
- La postulación queda con fuente y consentimiento.
- La vacante cerrada no acepta postulaciones.

**Prioridad:** P1.

**Estado actual:** formulario público simple; no career site ni multiposting. **Parcial.**

### M05 · Postulaciones y triaje

**Propósito:** convertir postulaciones en expedientes sin perder talento ni duplicar datos.

**Must-have:**
- Bandeja de postulaciones.
- Filtros por estado, cargo, familia, fuente, fecha.
- Detección de duplicados.
- Resumen de CV (IA o manual).
- Knockout questions.
- Aceptar/rechazar con motivo.
- Convertir en candidato + solicitud.
- Asignar responsable.
- Comunicación automática.

**Reglas:**
- Aceptar es transaccional: candidato + solicitud + evento.
- Rechazar exige motivo.
- No auto-rechazo por IA.
- Un candidato existente se reutiliza.

**Criterio de aceptación:**
- Aceptar dos veces no crea dos solicitudes.
- Rechazar sin motivo no se permite.
- El candidato recibe confirmación.

**Prioridad:** P0.

**Estado actual:** triaje funcional; falta motivo, duplicados, comunicación y transacción. **Parcial.**

### M06 · Expediente del candidato

**Propósito:** una vista única con todo lo que pasó y lo que falta.

**Must-have:**
- Datos básicos.
- Historial de postulaciones.
- Timeline de eventos.
- Documentos.
- Evaluaciones.
- Entrevistas.
- Informes.
- Notas internas.
- Consentimientos.
- Acciones según rol.

**Reglas:**
- El timeline es inmutable.
- Las notas internas no las ve el candidato.
- Los datos sensibles se muestran según rol.

**Criterio de aceptación:**
- Un reclutador entiende el estado en menos de 30 segundos.
- La jefatura ve solo lo que le corresponde.
- El candidato ve su estado, no notas internas.

**Prioridad:** P0.

**Estado actual:** ficha de candidato y solicitud separadas; sin timeline. **Parcial.**

### M07 · Evaluación psicolaboral

**Propósito:** aplicar la batería correcta y convertir resultados en evidencia.

**Must-have:**
- Catálogo de tests (propio o integrado).
- Batería por perfil/cargo.
- Asignación con link.
- Consentimiento específico.
- Instrucciones y tiempo.
- Controles de integridad (si el proveedor lo permite).
- Resultados y scoring.
- Interpretación del psicólogo.
- Historial de aplicaciones.
- Retención.

**Reglas:**
- Sin consentimiento no se aplica.
- Un test no se reutiliza fuera de su vigencia.
- El resultado no se muestra al candidato sin política definida.
- La interpretación es humana.
- No se comparan personas con rankings automáticos.

**Criterio de aceptación:**
- Asignar una batería genera un link único.
- El resultado llega al expediente.
- El psicólogo puede interpretar y firmar.
- El candidato puede ejercicio de derechos.

**Prioridad:** P0.

**Estado actual:** evaluación manual con resultado y observaciones. **No cumple.**

**Decisión build vs buy:** integrar un proveedor chileno/LATAM (EB Metrics, Kokoro, Evaluar o Hirint). No construir tests propios.

### M08 · Entrevistas y scorecards

**Propósito:** comparar candidatos con el mismo criterio y dejar evidencia.

**Must-have:**
- Disponibilidad y agenda.
- Autoservicio del candidato.
- Videollamada o presencial.
- Kit de entrevista por cargo.
- Preguntas y criterios.
- Scorecard por competencia.
- Notas y evidencias.
- Recordatorios.
- No-show.

**Reglas:**
- Mismas preguntas para todos los candidatos del mismo cargo.
- Scorecard obligatorio para avanzar.
- El feedback es confidencial.
- La agenda respeta zonas horarias y feriados.

**Criterio de aceptación:**
- Agendar requiere disponibilidad real.
- El scorecard queda en el expediente.
- La jefatura recibe recordatorio.

**Prioridad:** P0.

**Estado actual:** fecha de entrevista en el Planner; sin agenda ni scorecard. **Parcial.**

### M09 · Informes y decisiones

**Propósito:** emitir un informe defendible y una decisión trazable.

**Must-have:**
- Plantilla de informe por familia/cargo.
- Borrador asistido por IA (opcional).
- Revisión y aprobación del psicólogo.
- Dos versiones: clínica y cliente.
- PDF con versión y sello.
- Firma.
- Envío controlado.
- Registro de decisión.
- Comparador de candidatos (sin ranking automático).

**Reglas:**
- Sin interpretación no hay informe.
- Sin aprobación no se envía.
- El informe cliente no incluye datos clínicos.
- Toda versión queda archivada.
- El acceso se audita.

**Criterio de aceptación:**
- Generar un PDF tarda menos de 1 minuto.
- La versión cliente no expone datos clínicos.
- Se puede rastrear quién vio y descargó.

**Prioridad:** P0.

**Estado actual:** no hay generación de informe. **Falta.**

### M10 · Ofertas y onboarding

**Propósito:** cerrar el ciclo sin perder datos ni tiempo.

**Must-have:**
- Plantilla de oferta.
- Aprobaciones.
- Firma electrónica.
- Estado de oferta.
- Tareas de onboarding.
- Documentos.
- Handoff a HRIS.

**Reglas:**
- No se envía oferta sin aprobación.
- La firma es válida y auditada.
- El onboarding no duplica datos.

**Criterio de aceptación:**
- Una oferta aceptada genera el onboarding.
- El nuevo ingreso ve sus tareas.
- RRHH ve el estado.

**Prioridad:** P2.

**Estado actual:** no existe. **Falta.**

**Decisión:** no construir HRIS; integrar.

### M11 · Documentos y evidencia

**Propósito:** guardar y proteger la evidencia del proceso.

**Must-have:**
- Storage privado (S3/Supabase Storage).
- Categorías: CV, descriptor, tests, entrevista, informe, oferta, otros.
- Versiones.
- URLs firmadas.
- Límite de tamaño y formato.
- Antivirus (si se reciben archivos).
- Retención.
- Borrado seguro.
- Auditoría de acceso.

**Reglas:**
- Nada público por defecto.
- Descarga autenticada y autorizada.
- Un documento reemplazado no se pierde: se versiona.
- La retención se aplica por categoría.

**Criterio de aceptación:**
- Un usuario sin permiso no descarga ni con la URL.
- El documento sobrevive a un redeploy.
- La purga elimina el binario y deja el evento.

**Prioridad:** P0.

**Estado actual:** SharePoint + metadatos en Postgres, 3 tipos, sin versiones ni retención. **Parcial.**

### M12 · Comunicaciones y portal del candidato

**Propósito:** que nadie tenga que preguntar “¿cómo va?”.

**Must-have:**
- Correo transaccional.
- Plantillas por etapa.
- WhatsApp/SMS.
- Portal del candidato.
- Estado en tiempo real.
- Confirmaciones y recordatorios.
- Rechazo con feedback.
- Encuesta de experiencia.
- Preferencias de contacto.

**Reglas:**
- No se envía sin plantilla aprobada.
- El candidato puede optar por no recibir.
- Los datos de contacto se protegen.
- Los mensajes quedan registrados.

**Criterio de aceptación:**
- Cambiar de etapa dispara la comunicación correspondiente.
- El candidato ve su estado sin llamar.
- El rechazo se comunica con respeto.

**Prioridad:** P0.

**Estado actual:** no hay correo ni portal. **Falta.**

### M13 · Analítica y reportes

**Propósito:** medir el proceso para mejorarlo, no para decorar.

**Must-have:**
- Time-to-hire.
- Time-in-stage.
- Conversión por etapa.
- Fuente de reclutamiento.
- SLA por etapa.
- Carga por responsable.
- Tasa de aceptación de oferta.
- Quality of hire (post-contratación).
- Export CSV/PDF.
- Filtros por planta, familia, cargo, período.
- Alertas de “requiere atención”.

**Reglas:**
- Las métricas se calculan desde eventos, no desde campos manuales.
- No se muestran datos personales innecesarios.
- Los reportes respetan permisos.

**Criterio de aceptación:**
- Se puede responder “¿dónde se atasca el proceso?” en 2 clics.
- Un gerente ve solo su área.
- Los datos cuadran con el expediente.

**Prioridad:** P0.

**Estado actual:** dashboard de 4 KPIs y estadísticas básicas. **Parcial.**

### M14 · Administración, auditoría y compliance

**Propósito:** poder demostrar que el proceso fue justo y legal.

**Must-have:**
- Auditoría de accesos y cambios.
- Roles y permisos.
- Consentimientos versionados.
- Retención por categoría.
- Derechos del titular: acceso, rectificación, supresión, oposición.
- Política de privacidad.
- Registro de incidentes.
- Exportación de expediente.
- Bloqueo de cuenta.
- Configuración de integraciones.

**Reglas:**
- El log es inmutable.
- El borrado es lógico y luego físico.
- Las solicitudes de derechos tienen plazo y responsable.
- Los datos sensibles tienen acceso restringido.

**Criterio de aceptación:**
- Se puede responder a un candidato qué datos se tienen y dónde.
- Se puede borrar un expediente y dejar evidencia.
- Se puede ver quién accedió a un informe.

**Prioridad:** P0.

**Estado actual:** RLS sin políticas, sin auditoría, sin retención. **No cumple.**

### M15 · IA y automatizaciones

**Propósito:** reducir trabajo repetitivo sin perder control.

**Must-have:**
- Asistente público (FAQ).
- Resumen de CV.
- Detección de brechas.
- Sugerencia de preguntas.
- Borrador de informe con citas.
- Búsqueda semántica (opcional).
- Clasificación de postulaciones (opcional).
- Guardrails: PII, prompt injection, salida.
- HITL.
- Logs de IA.
- Métricas de uso y bloqueo.

**Reglas:**
- La IA no decide, no rankea, no puntúa personas.
- No usa datos sensibles.
- No inventa experiencia.
- Toda afirmación del informe debe tener cita o evidencia.
- El humano aprueba.

**Criterio de aceptación:**
- Un intento de prompt injection se bloquea.
- Una solicitud de PII se rechaza.
- Un borrador de informe se puede rastrear a las fuentes.
- El usuario sabe que habla con IA.

**Prioridad:** P1 (el asistente actual es P0; el resto es P1/P2).

**Estado actual:** Salmi público e interno con guardrails. **Parcial.**

### M16 · Integraciones

**Propósito:** conectar el producto con el mundo real sin construir todo.

**Must-have:**
- Correo (Resend/Postmark/SES).
- Calendario (Google/Microsoft).
- WhatsApp Business.
- Proveedor de tests.
- Storage.
- HRIS (export o API).
- Microsoft 365 (SharePoint/Planner/Teams).
- Webhooks/API.
- SSO.

**Reglas:**
- Cada integración tiene contrato, reintentos e idempotencia.
- Los errores se ven en un panel.
- Los secretos se rotan.
- Sin integración no se promete en la demo.

**Criterio de aceptación:**
- Un fallo de correo no pierde la postulación.
- Un evento de calendario se confirma.
- Un resultado de test llega al expediente.
- El estado de sincronización es visible.

**Prioridad:** P1.

**Estado actual:** API propia; sin integraciones externas. **Falta.**

### M17 · Operación y plataforma

**Propósito:** que el producto funcione incluso cuando algo falla.

**Must-have:**
- Ambientes: local, staging, producción.
- Migraciones versionadas.
- Backups y restore probado.
- Observabilidad: logs, métricas, trazas, alertas.
- CI/CD con tests.
- Feature flags.
- Rate limiting.
- Health checks.
- Runbooks.
- On-call del equipo.

**Reglas:**
- No se despliega sin tests verdes.
- No se aplica una migración sin backup.
- Los incidentes se registran.
- Los secretos no están en el repo.

**Criterio de aceptación:**
- Se puede restaurar un backup en menos de 1 hora.
- Una caída del LLM no tumba el producto.
- Un error 500 queda con trace ID.
- El deploy es repetible.

**Prioridad:** P0.

**Estado actual:** k3s, CI, health checks; faltan backups, alertas y observabilidad. **Parcial.**

---

## 7. Modelo de datos conceptual

### 7.1 Entidades principales

```mermaid
erDiagram
  ORGANIZACION ||--o{ USUARIO : tiene
  ORGANIZACION ||--o{ PLANTA : tiene
  ORGANIZACION ||--o{ FAMILIA_CARGO : define
  FAMILIA_CARGO ||--o{ PERFIL_CARGO : agrupa
  PERFIL_CARGO ||--o{ REQUISICION : origina
  REQUISICION ||--o{ POSTULACION : recibe
  CANDIDATO ||--o{ POSTULACION : realiza
  POSTULACION ||--o{ EVALUACION : genera
  EVALUACION ||--o{ TEST_APLICADO : contiene
  EVALUACION ||--o{ ENTREVISTA : contiene
  EVALUACION ||--o{ INFORME : produce
  POSTULACION ||--o{ DOCUMENTO : adjunta
  POSTULACION ||--o{ CONSENTIMIENTO : registra
  POSTULACION ||--o{ EVENTO_AUDITORIA : deja
  POSTULACION ||--o{ OFERTA : concluye
  INFORME ||--o{ INFORME_VERSION : versiona
  USUARIO ||--o{ ROL : tiene
  ROL ||--o{ PERMISO : incluye
```

### 7.2 Diccionario resumido

| Entidad | Campos clave | Reglas |
|---|---|---|
| `organizacion` | id, nombre, país, zona horaria | Multi-tenant futuro |
| `usuario` | id, org, nombre, correo, rol, estado | Único por org |
| `planta` | id, org, nombre, ciudad, región | Catálogo |
| `familia_cargo` | id, org, nombre | Catálogo |
| `perfil_cargo` | id, familia, cargo, competencias, batería, versión | Versionado |
| `requisicion` | id, perfil, planta, headcount, estado, aprobador | Flujo de aprobación |
| `postulacion` | id, requisición, candidato, fuente, estado, consentimiento | Snapshot |
| `candidato` | id, org, nombre, correo, teléfono, identificador | Deduplicación |
| `evaluacion` | id, postulación, psicólogo, estado, fecha | 1:1 con postulación |
| `test_aplicado` | id, evaluación, test, proveedor, estado, resultado | Integración |
| `entrevista` | id, evaluación, entrevistador, fecha, modalidad, scorecard | Evidencia |
| `informe` | id, evaluación, estado, versión, aprobador | Dos vistas |
| `documento` | id, postulación, tipo, storage_key, versión, retención | Privado |
| `consentimiento` | id, candidato, finalidad, versión, fecha, evidencia | Versionado |
| `evento_auditoria` | id, actor, acción, entidad, antes, después, ip, timestamp | Inmutable |
| `oferta` | id, postulación, estado, aprobador, firma | Flujo |
| `mensaje` | id, postulación, canal, plantilla, estado | Registro |
| `solicitud_derecho` | id, candidato, tipo, estado, plazo | Compliance |
| `interaccion_ia` | id, usuario, caso, prompt_hash, salida, aprobado | Auditoría IA |

### 7.3 Reglas de datos

1. **Snapshot:** la postulación guarda una copia de los datos al momento de aplicar (nombre, correo, CV), aunque el candidato cambie después.
2. **Versionado:** perfiles, informes, consentimientos y documentos tienen versión.
3. **Soft delete:** nada se borra físicamente sin pasar por retención y auditoría.
4. **PII separada:** los datos sensibles se etiquetan y se protegen con permisos.
5. **Eventos:** cada cambio de estado genera un evento inmutable.
6. **Idempotencia:** aceptar una postulación dos veces no duplica el expediente.
7. **Integridad referencial:** no hay documentos huérfanos ni evaluaciones sin postulación.
8. **Retención:** cada categoría tiene plazo y acción (anonimizar, borrar, archivar).

---

## 8. UX/UI

### 8.1 Principios

1. **Una tarea por pantalla.** No mezclar triaje, evaluación e informe.
2. **El estado siempre arriba.** Etapa, responsable, SLA y siguiente acción.
3. **Progressive disclosure.** Lo importante primero; el detalle a un clic.
4. **Mobile-first para el candidato.** Formulario de una columna, botones grandes, sin zoom.
5. **Desktop-first para el equipo.** Tablas densas, filtros, atajos.
6. **Español claro.** Sin jerga técnica en la UI.
7. **Accesibilidad AA.** Contraste, foco, labels, teclado, lectores.
8. **Sin callejones sin salida.** Siempre hay “volver”, “guardar borrador” o “cancelar”.
9. **Errores útiles.** Qué pasó, por qué, qué hacer.
10. **Consistencia.** Un solo sistema de componentes.

### 8.2 Mapa de navegación

**Candidato:**
- `/` portada
- `/empleos` listado
- `/empleos/:id` detalle
- `/postular/:id` formulario
- `/mi-postulacion` estado
- `/mi-postulacion/documentos`
- `/mi-postulacion/consentimiento`

**Equipo:**
- `/panel` inicio
- `/requisiciones` bandeja
- `/requisiciones/:id` detalle
- `/postulaciones` triaje
- `/candidatos` listado
- `/candidatos/:id` expediente
- `/evaluaciones` bandeja
- `/evaluaciones/:id` detalle
- `/entrevistas` agenda
- `/informes` bandeja
- `/analitica` KPIs
- `/administracion` catálogos, usuarios, auditoría, integraciones
- `/asistente` Salmi

### 8.3 Pantallas clave

| Pantalla | Objetivo | Elementos |
|---|---|---|
| **Bandeja de requisiciones** | Ver qué necesita atención | Estado, SLA, responsable, filtros |
| **Expediente** | Entender todo en 30 segundos | Timeline, próxima acción, documentos, evaluación, informe |
| **Triaje** | Decidir rápido | CV, resumen, knockout, motivos, aceptar/rechazar |
| **Evaluación** | Aplicar y ver resultados | Batería, estado, resultados, interpretación |
| **Agenda** | Coordinar sin correos | Slots, confirmación, recordatorio, modalidad |
| **Informe** | Revisar y aprobar | Borrador, evidencia, versión, PDF, envío |
| **Analítica** | Detectar cuellos de botella | Time-to-hire, stage, conversión, fuente, carga |
| **Administración** | Controlar el sistema | Usuarios, roles, catálogos, auditoría, integraciones |

### 8.4 Estados vacíos, carga y error

- **Vacío:** explicar qué hacer, no solo “no hay datos”.
- **Carga:** skeleton, no spinner infinito.
- **Error:** mensaje humano, código de soporte, reintento.
- **Sin permiso:** explicar por qué y a quién pedir acceso.
- **Sin conexión:** mostrar estado y reintentar.

### 8.5 Modo demo vs modo real

- **Modo demo:** datos ficticios, banner visible, sin integraciones reales.
- **Modo real:** datos del piloto, integraciones, auditoría.
- **Nunca** mezclar: el modo demo no debe poder enviar correos reales ni usar PII.

---

## 9. Estrategia de IA

### 9.1 Principios

1. **Asistir, no decidir.** La IA resume, sugiere y redacta; el humano aprueba.
2. **Evidencia.** Cada afirmación del informe debe citar fuente.
3. **Privacidad.** PII fuera del prompt; sanitización siempre activa.
4. **Seguridad.** El documento es dato no confiable; prompt injection se neutraliza.
5. **Transparencia.** El usuario sabe que es IA y qué limitaciones tiene.
6. **Trazabilidad.** Cada interacción queda registrada.
7. **No discriminación.** Sin atributos sensibles, sin scoring de personas.
8. **Costo controlado.** Modelos baratos, límites, fallback.

### 9.2 Casos de uso

| Caso | Valor | Riesgo | Prioridad |
|---|---|---|---|
| FAQ público | Menos carga, mejor experiencia | Alucinación | P0 (ya existe) |
| Resumen de CV | Menos lectura | Sesgo, PII | P1 |
| Brechas vs perfil | Mejor entrevista | Inferencia | P1 |
| Preguntas de entrevista | Consistencia | Preguntas indebidas | P1 |
| Notas de entrevista | Menos trabajo | Privacidad | P2 |
| Borrador de informe | Ahorro de horas | Alucinación, datos clínicos | P2 |
| Búsqueda semántica | Encontrar candidatos | Sesgo | P2 |
| Clasificación de postulaciones | Priorización | Auto-rechazo | NUNCA |

### 9.3 Arquitectura de IA

```mermaid
flowchart LR
  U[Usuario] --> W[Widget]
  W --> API[API]
  API --> CTX[Context Builder]
  CTX --> SAN[Sanitización PII]
  SAN --> PROMPT[Prompt versionado]
  PROMPT --> LLM[LLM + fallback]
  LLM --> VAL[Validación de salida]
  VAL --> LOG[Auditoría IA]
  LOG --> W
```

- El pod de IA no tiene acceso a la base.
- El backend resuelve el contexto y autoriza.
- La sanitización elimina PII e instrucciones.
- La salida se valida antes de mostrarse.
- El modelo tiene fallback y límite de costo.
- La interacción se registra sin guardar PII innecesaria.

### 9.4 Gobernanza

| Control | Implementación |
|---|---|
| Human-in-the-loop | Aprobación obligatoria en informe y decisión |
| Explicabilidad | Citas, fuentes, versión del prompt |
| Sesgo | Pruebas con casos sintéticos; revisión periódica |
| PII | Sanitización + minimización + retención |
| Prompt injection | Delimitadores + filtros + validación |
| Alucinación | “No hay evidencia” + citas obligatorias |
| Transparencia | Aviso de IA + limitaciones |
| Auditoría | Log de interacción y aprobación |
| Costo | Presupuesto, límites, modelo barato |
| Proveedor | ZDR o acuerdo; datos sintéticos en free |

### 9.5 Evaluación de IA

- **Golden set:** 50 casos con respuesta esperada.
- **Red team:** 20 intentos de PII, injection, decisión.
- **Métricas:** precisión, citas válidas, bloqueos, latencia, costo.
- **Frecuencia:** antes de cada release y trimestral.
- **Criterio de aceptación:** 0 fugas de PII, 0 recomendaciones de contratación, 100% de citas válidas en informes.

---

## 10. Seguridad, privacidad y compliance

> Este documento no es asesoría legal. Las decisiones deben revisarse con abogado y con TI/Seguridad.

### 10.1 Marco aplicable

| Norma | Qué exige | Impacto |
|---|---|---|
| **Ley 21.719** | Consentimiento, finalidad, minimización, derechos, retención, seguridad, transferencia internacional | Diseño de datos y procesos |
| **Ley 19.628** | Tratamiento de datos personales | Base actual |
| **Código del Trabajo art. 2** | No discriminación arbitraria; idoneidad al cargo | Pruebas y criterios |
| **Dictamen DT 501/2015** | Evaluaciones psicológicas procedentes si no anulan igualdad y son confidenciales | Proceso |
| **EU AI Act (si aplica)** | Reclutamiento es alto riesgo; documentación, logs, human oversight | Si se vende en EU |
| **NYC LL 144 (si aplica)** | Bias audit y aviso para AEDT | Si se opera en NYC |
| **ISO 27001 / SOC 2** | Seguridad y controles | Objetivo mediano plazo |

### 10.2 Clasificación de datos

| Nivel | Ejemplos | Control |
|---|---|---|
| **Público** | Vacantes, contenido del sitio | Sin restricción |
| **Interno** | Métricas agregadas, catálogos | Autenticado |
| **Personal** | Nombre, correo, teléfono, CV | RBAC + cifrado + retención |
| **Sensible** | Resultados psicológicos, salud, informes clínicos | Acceso clínico + auditoría + retención estricta |

### 10.3 Consentimiento

| Finalidad | Cuándo | Contenido | Vigencia |
|---|---|---|---|
| Postulación | Al aplicar | Quién trata, para qué, plazo, derechos | Proceso actual |
| Pruebas psicológicas | Antes de aplicar | Instrumento, qué mide, quién ve, plazo | Proceso actual |
| Referencias | Antes de contactar | A quién y para qué | Proceso actual |
| Procesos futuros | Opcional | Guardar CV para futuras vacantes | Plazo definido |
| Comunicaciones | Al aplicar | Canal y preferencia | Hasta oposición |

### 10.4 Retención

| Dato | Plazo sugerido | Acción |
|---|---|---|
| CV no seleccionado | 6–12 meses | Borrar o anonimizar |
| Postulación cerrada | 12–24 meses | Archivar y purgar |
| Resultados de tests | Según normativa y política | Borrar |
| Informe psicolaboral | Según obligación legal | Archivar con acceso restringido |
| Documentos de contratados | Según obligación laboral | Archivar |
| Logs de auditoría | 24–36 meses | Archivar |
| Conversaciones de IA | 30–90 días | Borrar |

> Los plazos deben validarse con legal. La ley no fija todos los plazos; la empresa debe definirlos y justificarlos.

### 10.5 Derechos del titular

- **Acceso:** exportar el expediente.
- **Rectificación:** corregir datos.
- **Supresión:** borrar cuando no haya obligación legal.
- **Oposición:** negarse a ciertos tratamientos.
- **Portabilidad:** formato legible.
- **Bloqueo:** mientras se resuelve una solicitud.

**Proceso:** canal único, identificación, plazo, responsable, registro.

### 10.6 Seguridad técnica

- SSO/MFA.
- RBAC + ABAC.
- Cifrado en tránsito y en reposo.
- Secretos en vault.
- Backups cifrados y restore probado.
- Rate limiting.
- WAF/Cloudflare.
- Antivirus en archivos.
- Logs sin PII.
- Revisión de dependencias.
- Pruebas de seguridad.
- Plan de incidentes.

### 10.7 IA y decisiones automatizadas

- No decisiones automatizadas que afecten significativamente al candidato.
- No perfilamiento sensible.
- No scoring de video/emoción.
- Explicabilidad y revisión humana.
- Registro de la intervención humana.
- Evaluación de impacto antes de producción.

### 10.8 Documentos legales

- Términos de servicio.
- Política de privacidad.
- DPA con clientes.
- Acuerdos con proveedores (LLM, tests, correo, WhatsApp).
- Política de retención.
- Política de IA.
- Procedimiento de incidentes.
- Consentimientos.

---

## 11. Arquitectura técnica

### 11.1 Principios

1. **Monolito modular primero.** No microservicios.
2. **Postgres como fuente de verdad.**
3. **Worker para lo asíncrono.** Correos, integraciones, reportes.
4. **Storage de objetos para archivos.**
5. **Cola en Postgres** (`FOR UPDATE SKIP LOCKED`) mientras el volumen sea bajo.
6. **Contratos claros** entre frontend, API y worker.
7. **Feature flags** para releases.
8. **Observabilidad desde el día 1.**
9. **Infra reproducible.**
10. **Costo proporcional al uso.**

### 11.2 Arquitectura objetivo

```mermaid
flowchart LR
  C[Candidato] --> WEB[Frontend React]
  E[Equipo] --> WEB
  WEB --> API[API Express]
  API --> DB[(PostgreSQL)]
  API --> ST[(Object Storage)]
  API --> Q[Cola Postgres]
  Q --> W[Worker]
  W --> MAIL[Correo]
  W --> WA[WhatsApp]
  W --> CAL[Calendario]
  W --> TESTS[Proveedor de tests]
  API --> IA[Asistente]
  IA --> LLM[LLM]
  API --> AUD[(Auditoría)]
```

### 11.3 Componentes

| Componente | Responsabilidad | Tecnología |
|---|---|---|
| Frontend | Portal y consola | React 19, Vite, TS, Tailwind |
| API | Dominio, permisos, validación | Express 5, Zod |
| Worker | Async, integraciones, reportes | Node.js |
| Asistente | IA y guardrails | Node.js, OpenRouter |
| DB | Datos, auditoría, cola | PostgreSQL/Supabase |
| Storage | Archivos | S3/Supabase Storage |
| Correo | Transaccional | Resend/Postmark/SES |
| WhatsApp | Mensajería | Meta Cloud API/Twilio |
| Tests | Psicometría | Proveedor local |
| Observabilidad | Logs, métricas, trazas | OpenTelemetry + proveedor |

### 11.4 Build vs buy

| Capacidad | Decisión | Por qué |
|---|---|---|
| Identidad | Comprar (Supabase Auth/Entra) | Complejo y regulado |
| Storage | Comprar (S3/Supabase) | Seguridad y escala |
| Correo | Comprar | Entregabilidad |
| WhatsApp | Comprar | API oficial |
| Calendario | Comprar | Integración |
| Tests | Integrar | Validación psicométrica |
| E-signature | Comprar | Legal |
| Background checks | Integrar | Regulación |
| ATS core | Construir | Es el núcleo |
| Informe | Construir | Es la diferencia |
| Analítica | Construir | Es la diferencia |
| IA | Comprar modelo + construir orquestación | Guardrails propios |

### 11.5 Ambientes

| Ambiente | Uso | Datos |
|---|---|---|
| Local | Desarrollo | Ficticios |
| Staging | QA y demo | Ficticios |
| Producción | Piloto | Reales con contrato |
| Sandbox | Integraciones | Ficticios |

### 11.6 CI/CD

- Lint + typecheck.
- Tests unitarios.
- Tests de integración.
- Tests E2E.
- Migraciones en staging.
- Build de imágenes.
- Deploy a k3s.
- Smoke test.
- Rollback documentado.

### 11.7 Observabilidad

- Logs estructurados con trace ID.
- Métricas: latencia, errores, cola, integraciones.
- Trazas en flujos críticos.
- Alertas: caída, error rate, cola atascada, backup fallido.
- Panel de integraciones.
- Panel de IA (costo, bloqueos, latencia).

### 11.8 Testing

| Tipo | Qué cubre | Herramienta |
|---|---|---|
| Unitario | Lógica pura, validaciones | Vitest |
| Componentes | UI, estados, permisos | Testing Library |
| API | Contratos, errores | Supertest |
| Integración | DB, storage, cola | Testcontainers |
| E2E | Flujo completo | Playwright |
| Accesibilidad | WCAG | axe |
| Carga | Picos | k6 |
| Seguridad | OWASP, dependencias | ZAP, audit |
| IA | Golden set, red team | Scripts |

### 11.9 Migración y datos

- Migraciones versionadas.
- Seed ficticio.
- Scripts de importación.
- Validación de integridad.
- Backup antes de migrar.
- Rollback.
- No migrar datos reales sin contrato y consentimiento.

### 11.10 Costos de referencia

| Ítem | Demo | Piloto |
|---|---|---|
| Infra k3s | USD 0–20/mes | USD 20–50/mes |
| DB | Free tier | USD 25–50/mes |
| Storage | Free tier | USD 5–20/mes |
| LLM | USD 0–10/mes | USD 20–100/mes |
| Correo | Free tier | USD 10–20/mes |
| WhatsApp | — | Por conversación |
| Tests | Prueba | Cotización |
| Dominio/Cloudflare | USD 10–20/año | Igual |
| **Total** | **USD 0–50/mes** | **USD 100–300/mes + tests** |

> Los valores son referenciales y deben validarse con cotizaciones.

---

## 12. Roadmap por fases

> **Advertencia de realismo:** con 3 personas part-time, esto es un plan de 9–12 meses. Con dedicación full-time, 6–8 meses. Si se promete todo para “la próxima semana”, se rompe la calidad. La ventaja competitiva será la profundidad, no la velocidad.

### Fase 0 · Cirugía de confianza (2–3 semanas)

**Objetivo:** que la próxima presentación no tenga vergüenza técnica.

**Alcance:**
- Auth real (password + roles).
- RLS por rol/asignación o, mínimo, autorización server-side estricta.
- Auditoría básica.
- Expediente único con timeline.
- Seed creíble.
- E2E del flujo.
- Video de respaldo.
- Runbook de demo.

**Criterio de salida:**
- El flujo postular → triar → evaluar → informe se muestra completo.
- No hay “éxito ficticio”.
- Un usuario sin permiso no accede.
- La demo se recupera de un fallo con video.

**Demo:** 8 minutos, un candidato, un psicólogo, una jefatura.

### Fase 1 · Expediente profesional (4–6 semanas)

**Objetivo:** que el expediente sea la unidad de trabajo.

**Alcance:**
- Requisición + aprobación.
- Perfil de cargo versionado.
- Postulación + consentimiento.
- Triaje transaccional.
- Timeline y notas.
- Documentos con storage privado.
- Comunicaciones transaccionales.
- Portal del candidato.

**Criterio de salida:**
- Un candidato puede postular y ver su estado.
- Un analista puede triar y convertir.
- Un psicólogo ve el expediente completo.
- Un documento no se descarga sin permiso.

### Fase 2 · Evaluación psicolaboral (6–8 semanas)

**Objetivo:** que la evaluación sea el corazón del producto.

**Alcance:**
- Integración con proveedor de tests.
- Batería por perfil.
- Asignación y aplicación.
- Resultados y scoring.
- Interpretación del psicólogo.
- Consentimiento específico.
- Retención.
- Controles de integridad.

**Criterio de salida:**
- Asignar una batería genera link.
- El resultado llega al expediente.
- El psicólogo interpreta y firma.
- El candidato ejerce derechos.

### Fase 3 · Entrevista y decisión (4–6 semanas)

**Objetivo:** comparar con el mismo criterio y decidir con evidencia.

**Alcance:**
- Agenda y autoservicio.
- Kit de entrevista.
- Scorecard.
- Notas.
- Comparador.
- Decisión y fundamento.
- Comité.

**Criterio de salida:**
- Agendar sin correos.
- Scorecard obligatorio.
- Decisión con evidencia.
- Jefatura ve avance.

### Fase 4 · Informe y cierre (4–6 semanas)

**Objetivo:** emitir el informe que hoy nadie puede defender.

**Alcance:**
- Plantilla por cargo.
- Borrador asistido (opcional).
- Aprobación.
- Dos versiones.
- PDF.
- Envío controlado.
- Oferta.
- Onboarding básico.

**Criterio de salida:**
- PDF en menos de 1 minuto.
- Versión cliente sin datos clínicos.
- Trazabilidad de acceso.
- Oferta aceptada → onboarding.

### Fase 5 · Analítica y compliance (4–6 semanas)

**Objetivo:** demostrar que el proceso funciona y cumple.

**Alcance:**
- KPIs de proceso.
- SLA y alertas.
- Fuente y conversión.
- Calidad de hire.
- Auditoría completa.
- Retención y derechos.
- Política de privacidad.
- DPIA.
- Reportes exportables.

**Criterio de salida:**
- “¿Dónde se atasca?” en 2 clics.
- “¿Qué datos tienen de mí?” en 1 clic.
- Borrado con evidencia.
- Reporte para auditoría.

### Fase 6 · IA diferenciadora (6–8 semanas)

**Objetivo:** que la IA ahorre horas sin perder control.

**Alcance:**
- Resumen de CV.
- Brechas.
- Preguntas.
- Borrador de informe con citas.
- Búsqueda semántica.
- Evaluación de IA.
- Panel de uso y bloqueos.

**Criterio de salida:**
- 0 fugas de PII.
- 0 recomendaciones de contratación.
- 100% de citas válidas.
- Ahorro medible en informe.

### Fase 7 · Integraciones y escala (8–12 semanas)

**Objetivo:** dejar de ser una isla.

**Alcance:**
- Microsoft 365 (SharePoint/Planner/Teams).
- HRIS.
- API/webhooks.
- Multi-tenant.
- Planes y facturación.
- Soporte.
- Certificaciones (camino).

**Criterio de salida:**
- Piloto con empresa real.
- Integración estable.
- Onboarding de cliente en 1 día.
- Costo por cliente controlado.

### 12.1 Calendario de referencia

| Mes | Foco | Entregable |
|---|---|---|
| 1 | Fase 0 | Demo profesional + auth + auditoría |
| 2–3 | Fase 1 | Expediente + portal + documentos |
| 3–4 | Fase 2 | Tests + interpretación |
| 4–5 | Fase 3 | Agenda + scorecards |
| 5–6 | Fase 4 | Informe + oferta |
| 6–7 | Fase 5 | Analítica + compliance |
| 7–9 | Fase 6 | IA diferenciadora |
| 9–12 | Fase 7 | Integraciones + piloto |

### 12.2 Qué se puede mostrar en cada fase

| Fase | Demo |
|---|---|
| 0 | Flujo completo con datos ficticios y video |
| 1 | Candidato postula, analista triaja, psicólogo ve expediente |
| 2 | Batería aplicada y resultados |
| 3 | Entrevista agendada y scorecard |
| 4 | Informe aprobado y PDF |
| 5 | Dashboard de SLA y auditoría |
| 6 | IA resumiendo y redactando con citas |
| 7 | Integración con M365 y piloto |

---

## 13. Qué no construir

| No construir | Por qué | Alternativa |
|---|---|---|
| Nómina, asistencia, beneficios | Otro producto; Buk/Talana lo dominan | Integrar |
| Bolsa de empleo masiva | Requiere red y ventas | Integrar portales |
| Tests psicométricos propios | Requiere validación y normas | Integrar proveedor |
| Scoring de video/emoción | Sesgo y regulación | Entrevista humana |
| Background checks | Regulación y operación | Integrar |
| App nativa | Web mobile-first basta | PWA |
| CRM para agencias | Otro mercado | Enfocarse en empresa |
| Blockchain, gamificación profunda | Distracción | Nada |
| Multi-tenant desde el día 1 | Complejidad prematura | Diseñar para después |
| 40 dashboards | Ruido | 5 KPIs accionables |

---

## 14. Métricas

### 14.1 North Star

> **Expedientes cerrados con evidencia completa y dentro del SLA.**

### 14.2 Métricas de producto

| Métrica | Definición | Meta |
|---|---|---|
| Time-to-hire | Días desde requisición aprobada hasta oferta aceptada | Reducir 30% |
| Time-in-stage | Días promedio por etapa | Identificar cuello de botella |
| Conversión por etapa | % que avanza | Mejorar 10% |
| Tasa de finalización de postulación | % que termina el formulario | > 80% |
| Tasa de completitud de tests | % que termina la batería | > 85% |
| Tiempo de informe | Horas desde entrevista hasta PDF | < 48 h |
| Cumplimiento de SLA | % de etapas dentro del plazo | > 90% |
| Adopción | Usuarios activos / usuarios totales | > 80% |
| NPS del candidato | Encuesta | > 40 |
| Costo por contratación | Costo total / contrataciones | Medir |
| Calidad de hire | Evaluación a 3/6 meses | Medir |

### 14.3 Métricas de IA

| Métrica | Meta |
|---|---|
| Fugas de PII | 0 |
| Recomendaciones de contratación | 0 |
| Citas válidas en informes | 100% |
| Bloqueos de injection | 100% |
| Latencia p95 | < 5 s |
| Costo por consulta | < USD 0,01 |
| Satisfacción con IA | > 4/5 |

### 14.4 Métricas de operación

| Métrica | Meta |
|---|---|
| Uptime | 99,5% |
| Error rate | < 1% |
| Restore de backup | < 1 h |
| Deploy exitoso | > 95% |
| Incidentes de seguridad | 0 |

---

## 15. Modelo operativo para 3 personas

### 15.1 Roles

| Persona | Rol principal | Rol secundario |
|---|---|---|
| **Vicente** | Producto, arquitectura, frontend, IA | Cloud, demo |
| **Nicolás** | Backend, QA, requisitos | Integraciones |
| **Jeremy** | Datos, DBA, soporte full-stack | Reportes, operación |

### 15.2 Cadencia

- **Semanal:** planning, revisión, demo interna.
- **Diario:** standup de 10 minutos.
- **Quincenal:** revisión de roadmap y riesgos.
- **Mensual:** retrospectiva y métricas.
- **Por release:** checklist y changelog.

### 15.3 Definición de terminado

- Código mergeado.
- Tests verdes.
- Documentación actualizada.
- Migración aplicada en staging.
- Demo funcionando.
- Sin secretos ni PII.
- Changelog.

### 15.4 Reglas de trabajo

1. Un cambio, una prueba.
2. Un issue, un responsable.
3. Un ADR por decisión de arquitectura.
4. No se trabaja en dos frentes que dependan del mismo contrato.
5. No se promete una integración sin sandbox.
6. No se usa PII real en desarrollo.
7. No se deja una demo sin video de respaldo.

### 15.5 Presupuesto

- Infra: USD 0–50/mes en demo.
- Piloto: USD 100–300/mes + tests.
- Legal: revisión puntual.
- Contabilidad: no necesaria hasta vender.
- Marketing: no necesario hasta piloto.

### 15.6 Soporte

- Un canal (correo/WhatsApp).
- Horario acotado.
- SLA best effort.
- Base de conocimiento.
- No 24/7 hasta que haya contrato.

### 15.7 Legal y comercial

- Términos y privacidad.
- DPA.
- Contrato de piloto.
- Seguro (evaluar).
- Facturación (evaluar).
- No vender sin revisión legal.

---

## 16. Estrategia para ganar el desafío

### 16.1 Qué evalúa un jurado (y qué no)

| Lo que impresiona | Lo que no impresiona |
|---|---|
| Problema real y validado | “Tenemos 40 pantallas” |
| Flujo completo y demo fluida | Feature tour sin historia |
| Evidencia y trazabilidad | “Usamos IA” sin gobernanza |
| Diferenciación clara | “Somos como Workday” |
| Métricas y aprendizaje | Número de commits |
| Honestidad sobre límites | Promesas infladas |

### 16.2 Guion de 8 minutos

| Minuto | Qué decir / mostrar |
|---|---|
| 0:00–0:40 | Problema: el expediente vive en Forms, correo y Excel. Candidato sin estado, RRHH sin evidencia. |
| 0:40–1:20 | Tesis: “el sistema operativo del expediente psicolaboral”. |
| 1:20–2:00 | Requisición y perfil (1 pantalla). |
| 2:00–2:40 | Candidato postula desde el móvil y consiente. |
| 2:40–3:20 | Analista triaja con resumen y knockout. |
| 3:20–4:20 | Psicólogo asigna batería y ve resultados. |
| 4:20–5:00 | Entrevista con kit y scorecard. |
| 5:00–6:00 | Informe con evidencia, aprobación y PDF. |
| 6:00–6:40 | Dashboard: time-to-hire, SLA, carga. |
| 6:40–7:20 | IA gobernada: PII, injection, HITL. |
| 7:20–8:00 | Cierre: “la IA asistió, el humano decidió, todo quedó auditado”. |

### 16.3 Demo: reglas de oro

1. **Un solo caso.** No saltar entre candidatos.
2. **Datos sembrados.** Nada de crear desde cero en vivo.
3. **Dos roles.** Mostrar que el candidato no ve lo interno.
4. **Un ataque de IA.** PII o injection; se bloquea.
5. **Un informe.** PDF real.
6. **Un número.** Time-to-hire o SLA.
7. **Video de respaldo.** Si falla internet, se reproduce.
8. **No mostrar código** si el formato es de producto; tenlo listo para preguntas técnicas.
9. **No prometer** lo que no está.
10. **Cerrar con la frase.**

### 16.4 Preguntas probables y respuestas

| Pregunta | Respuesta |
|---|---|
| ¿Cómo validaron el problema? | Entrevistas con RRHH/psicólogos + proceso real documentado. (Si no está hecho, hacerlo antes.) |
| ¿Qué los diferencia de Buk? | Buk es suite HR; nosotros somos el expediente psicolaboral profundo, integrado. |
| ¿Qué los diferencia de Evaluar? | Ellos venden tests; nosotros gestionamos el proceso completo, la jefatura y el cumplimiento. |
| ¿Por qué no hacen tests propios? | Requiere validación psicométrica; integramos proveedores locales. |
| ¿Cómo evitan el sesgo de IA? | No decide, no rankea, no usa datos sensibles; HITL y auditoría. |
| ¿Cómo cumplen la Ley 21.719? | Consentimiento, finalidad, retención, derechos, acceso por rol. |
| ¿Qué pasa si el LLM falla? | Fallback determinístico y modo sin IA. |
| ¿Cómo ganan dinero? | Suscripción por empresa/volumen + implementación; piloto. |
| ¿Qué falta? | Tests, informe, integraciones, compliance y piloto. |
| ¿Por qué deberían ganar? | Porque resolvemos el problema completo, no una pantalla. |

### 16.5 Cómo cerrar la brecha de validación con RRHH

No necesitan ser una empresa para validar:

1. **5 entrevistas** con psicólogos o reclutadores (30 min).
2. **1 mapa de proceso** real, con permiso.
3. **1 carta de intención** de piloto (no vinculante).
4. **1 caso de uso** documentado con tiempos.
5. **1 feedback** sobre el prototipo.

Eso se muestra como evidencia y vale más que 50 features.

### 16.6 Comparativa para el jurado

> Esta tabla describe el **producto objetivo al final del roadmap**, no el estado actual. Para el estado real, usar la matriz de la sección 5.

| Criterio | Equipos estudiantes | Suite HR | ATS global | Nosotros (objetivo) |
|---|---|---|---|---|
| Flujo psicolaboral completo | Parcial | Parcial | No | **Sí** |
| Tests integrados | No | Parcial | No | **Sí (integrado)** |
| Informe con evidencia | Parcial | Parcial | No | **Sí** |
| Cumplimiento Chile | No | Parcial | No | **Sí** |
| IA gobernada | No | Parcial | Parcial | **Sí** |
| Desplegado | Algunos | Sí | Sí | **Sí** |
| Precio accesible | — | Medio | Alto | **Medio** |
| Foco en el problema | Bajo | Medio | Bajo | **Alto** |

### 16.7 Qué mostrar y qué no

**Mostrar:**
- Flujo completo.
- Informe PDF.
- Auditoría.
- Bloqueo de IA.
- Métricas.
- Tests verdes.
- Deploy.

**No mostrar:**
- Pantallas a medio hacer.
- Código sin contexto.
- Datos reales.
- Promesas de roadmap como si fueran producto.
- Comparaciones agresivas con otros equipos.

---

## 17. Riesgos y mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| El equipo no alcanza el roadmap | Alta | Alto | Fases pequeñas, priorizar P0, recortar P2 |
| Dependencia de un proveedor de tests | Media | Alto | Evaluar 2, contrato, fallback manual |
| Fuga de datos | Baja | Muy alto | Sanitización, RBAC, auditoría, pruebas |
| Ley 21.719 cambia | Media | Medio | Diseño flexible, revisión legal |
| Demo falla en vivo | Media | Alto | Video, seed, runbook |
| LLM cae o sube de precio | Media | Medio | Fallback, modelo barato, presupuesto |
| Falta de validación con RRHH | Alta | Alto | 5 entrevistas, carta de intención |
| Complejidad multi-tenant | Media | Medio | Postergar |
| Burnout del equipo | Media | Alto | Alcance realista, sprints, descanso |
| Competencia copia features | Media | Bajo | Foso en dominio y confianza |
| Costos de infra | Baja | Bajo | Free tier, medir |
| Requisitos académicos cambian | Media | Medio | Documentar decisiones, flexibilidad |

---

## 18. Decisiones abiertas

| # | Decisión | Opciones | Responsable | Fecha límite |
|---|---|---|---|---|
| 1 | Proveedor de tests | EB Metrics / Kokoro / Evaluar / Hirint | Vicente + Jeremy | Fase 2 |
| 2 | Identidad | Supabase Auth / Entra ID / propio | Vicente | Fase 0 |
| 3 | Storage | Supabase Storage / S3 / R2 | Jeremy | Fase 1 |
| 4 | Correo | Resend / Postmark / SES | Nicolás | Fase 1 |
| 5 | WhatsApp | Meta Cloud API / Twilio | Nicolás | Fase 3 |
| 6 | Multi-tenant | Ahora / después | Vicente | Fase 7 |
| 7 | Nombre del producto | AquaChile / marca propia | Equipo | Fase 1 |
| 8 | Modelo de negocio | Suscripción / por uso / piloto | Equipo | Fase 7 |
| 9 | Certificaciones | ISO 27001 / SOC 2 / ninguna aún | Equipo | Fase 7 |
| 10 | Alcance legal | Abogado / plantillas | Equipo | Fase 5 |

---

## 19. Anexos

### A. Glosario

| Término | Definición |
|---|---|
| **ATS** | Applicant Tracking System; sistema de seguimiento de candidatos |
| **Expediente** | Conjunto de datos, documentos y eventos de un candidato en un proceso |
| **Requisición** | Solicitud formal para cubrir una vacante |
| **Perfil de cargo** | Definición de competencias, criterios y batería para un cargo |
| **Batería** | Conjunto de tests aplicados a un candidato |
| **Scorecard** | Ficha estructurada de evaluación de entrevista |
| **HITL** | Human-in-the-loop; el humano aprueba |
| **PII** | Información personal identificable |
| **DPIA** | Evaluación de impacto en protección de datos |
| **SLA** | Acuerdo de nivel de servicio; plazo comprometido |
| **Time-to-hire** | Días desde requisición hasta contratación |
| **Quality of hire** | Calidad de la contratación medida post-ingreso |

### B. Matriz de competidores

| Producto | Categoría | Fortaleza | Debilidad | Qué copiar |
|---|---|---|---|---|
| Workday | ATS enterprise | Robustez, analítica, HCM | Caro, lento, sin foco psicolaboral | Requisiciones, analítica |
| Greenhouse | ATS | Structured hiring, scorecards | Reporting, mobile, precio | Scorecards, interview kits |
| Ashby | ATS | Todo-en-uno, analítica | Precio, complejidad | Pipeline, analytics |
| Workable | ATS SMB | Sourcing, facilidad | Profundidad | Formularios, sourcing |
| Teamtailor | ATS | Employer branding, UX | Precio, foco | Career site, comunicación |
| Buk | Suite HR Chile | Nómina, adopción | Selección superficial | Onboarding, integración |
| Rankmi | Suite HR LATAM | IA, onboarding | Complejidad | IA, requisiciones |
| Talana | Suite HR Chile | Nómina, facilidad | Selección básica | Métricas, portal |
| HiringRoom | ATS LATAM | Multiposting, simplicidad | Poca profundidad | Publicación, portales |
| Pandapé | ATS LATAM | WhatsApp, volumen | Poca profundidad psicolaboral | Postulación móvil |
| Evaluar | ATS + tests | Psicometría, IA, LATAM | Complejidad, precio | Tests, informes |
| Kokoro | Tests | Catálogo, metodología | No es ATS | Baterías por cargo |
| Genomawork | ATS + tests | Gamificación, volumen | Precio, foco | Evaluaciones, WhatsApp |
| Hirint | Tests | Ciencia, catálogo | No es ATS | Informes, normas |
| EB Metrics | Tests Chile | Pruebas locales | No es ATS | Abili-T, Personali-T |
| Assessio | Tests | MAP, Matrigma, ciencia | No es ATS | Normas, interpretación |
| SHL | Tests enterprise | Catálogo, validez | Caro, global | Informes, certificación |
| TestGorilla | Tests | Catálogo, precio | No es ATS | Anti-cheating |
| HireVue | Video + tests | Escala, ciencia | Riesgo ético | Entrevistas estructuradas |
| Paradox | IA conversacional | Volumen, WhatsApp | No es ATS profundo | Conversación |
| Metaview | IA notas | Notas, integración | No es ATS | Notas de entrevista |

### C. Priorización MoSCoW

| Prioridad | Módulos |
|---|---|
| **Must** | M01, M02, M03, M05, M06, M07, M09, M11, M12, M14, M17 |
| **Should** | M04, M08, M13, M16 |
| **Could** | M10, M15 (el asistente actual ya existe; el resto de IA es Could) |
| **Won't** | Nómina, bolsa de empleo, tests propios, video scoring |

### D. Endpoints propuestos (resumen)

**Público:**
- `GET /api/empleos`
- `GET /api/empleos/:id`
- `POST /api/postulaciones`
- `GET /api/postulaciones/:token`
- `POST /api/consentimientos`
- `POST /api/asistente/publico/chat`

**Interno:**
- `GET/POST /api/requisiciones`
- `PATCH /api/requisiciones/:id/aprobar`
- `GET/POST /api/perfiles`
- `GET /api/postulaciones`
- `PATCH /api/postulaciones/:id/aceptar`
- `PATCH /api/postulaciones/:id/rechazar`
- `GET /api/candidatos`
- `GET /api/candidatos/:id/expediente`
- `GET/POST /api/evaluaciones`
- `POST /api/evaluaciones/:id/tests`
- `GET /api/evaluaciones/:id/resultados`
- `POST /api/evaluaciones/:id/interpretacion`
- `GET/POST /api/entrevistas`
- `POST /api/entrevistas/:id/scorecard`
- `GET/POST /api/informes`
- `POST /api/informes/:id/aprobar`
- `GET /api/informes/:id/pdf`
- `GET /api/analitica`
- `GET /api/auditoria`
- `GET/POST /api/administracion/usuarios`
- `GET/POST /api/administracion/catalogos`
- `GET /api/asistente/conversaciones`

### E. Máquinas de estado

**Requisición:**
`borrador → pendiente_aprobación → aprobada → publicada → cerrada | cancelada`

**Postulación:**
`recibida → en_triaje → aceptada → convertida | rechazada`

**Evaluación:**
`asignada → en_progreso → completada → interpretada → informe_borrador → informe_aprobado → enviada`

**Informe:**
`borrador → en_revisión → aprobado → enviado → archivado`

**Oferta:**
`borrador → pendiente_aprobación → enviada → aceptada | rechazada → contratado`

### F. Checklist de aceptación profesional

- [ ] Auth real y RBAC.
- [ ] RLS o autorización estricta.
- [ ] Auditoría de accesos.
- [ ] Expediente único.
- [ ] Requisición y aprobación.
- [ ] Postulación mobile-first.
- [ ] Consentimiento versionado.
- [ ] Triaje transaccional.
- [ ] Tests integrados.
- [ ] Interpretación del psicólogo.
- [ ] Entrevista con scorecard.
- [ ] Informe con dos versiones.
- [ ] Oferta y onboarding básico.
- [ ] Storage privado.
- [ ] Retención y derechos.
- [ ] Comunicaciones.
- [ ] Portal del candidato.
- [ ] Analítica de proceso.
- [ ] IA con guardrails.
- [ ] Observabilidad.
- [ ] Backups y restore.
- [ ] E2E.
- [ ] Accesibilidad.
- [ ] Documentación.
- [ ] Demo de 8 minutos.
- [ ] Video de respaldo.

### G. Referencias

**Internas:**
- [`README.md`](../../README.md)
- [`ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md)
- [`ALCANCE_MVP.md`](../arquitectura/ALCANCE_MVP.md)
- [`PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md)
- [`MOTOR_INFORME_IA.md`](../producto-m365/MOTOR_INFORME_IA.md)
- [`POLITICA_DATOS.md`](../asistente/POLITICA_DATOS.md)
- [`SPRINTS.md`](../entregas/SPRINTS.md)

**Externas:**
- Workday Talent Acquisition: https://www.workday.com/en-us/products/talent-management/talent-acquisition.html
- Greenhouse ATS: https://www.greenhouse.com/features
- Ashby planes: https://docs.ashbyhq.com/which-features-are-available-on-each-ashby-all-in-one-plan
- Workable features: https://www.workable.com/features
- Teamtailor features: https://www.teamtailor.com/en-us/all-features/
- Pinpoint ATS features: https://www.pinpointhq.com/insights/applicant-tracking-system-features
- Buk Selección: https://www.buk.cl/productos/desarrollo-organizacional/reclutamiento-y-seleccion
- Rankmi Selección: https://www.rankmi.com/talento-y-desarrollo/seleccion-y-onboarding
- Talana Reclutamiento: https://ayuda.talana.com/hc/es-419/articles/34655331259923
- HiringRoom: https://hiringroom.com/
- Pandapé: https://www.pandape.com/ats-pymes/
- Evaluar ATS: https://www.evaluar.com/software-seleccion-personal-ia/ats-reclutamiento-seleccion/
- Kokoro: https://testkokoro.com/plataforma-de-evaluacion-de-candidatos/
- Genomawork: https://www.genoma.work/plataforma-de-seleccion-de-personas-genomawork
- Hirint: https://hirint.io/test-psicologico-laboral/
- EB Metrics: https://www.ebmetrics.cl/
- Assessio MAP: https://assessio.com/personality-map/
- TestGorilla: https://www.testgorilla.com/pricing/
- HireVue: https://www.hirevue.com/platform/online-video-interviewing-software
- Paradox: https://www.paradox.ai/products/conversational-apply
- Metaview: https://www.metaview.ai/interview-notes
- SHL: https://www.shl.com/products/
- Ley 21.719: https://www.bcn.cl/leychile/navegar?idNorma=1209272
- Guía Ley 21.719 y selección: https://www.headhunterschile.cl/blog/ley-21719-datos-personales-seleccion-de-personal
- NYC LL 144: https://www.nyc.gov/site/dca/about/automated-employment-decision-tools.page
- EU AI Act: https://artificialintelligenceact.eu/high-level-summary/
- HN “Why ATS are broken by design”: https://www.saj.ad/2026/ats

---

## 20. Cómo se usa este documento

1. **Como brújula:** cada decisión de producto se contrasta con la tesis y los principios.
2. **Como backlog:** los módulos M01–M17 y las fases F0–F7 se convierten en issues.
3. **Como contrato:** lo que se promete en una demo debe estar en la matriz de estado.
4. **Como evidencia:** el jurado, el profesor y RRHH pueden ver qué está hecho y qué falta.
5. **Como memoria:** las decisiones abiertas se cierran con ADR y se actualizan aquí.

**Regla final:** si una feature no ayuda a cerrar un expediente con evidencia, no entra. Si no se puede explicar en una frase, no está lista. Si no se puede demostrar en 8 minutos, no es el foco.
