# Estudio de mercado — competencia "AquaChile" (evaluación psicolaboral)

> **Fecha:** 2026-11-01
> **Alcance:** repositorios públicos de terceros que implementan el mismo caso (reclutamiento + evaluación psicolaboral para AquaChile).
> **Objetivo:** identificar competencia real, extraer datos de dominio (formularios, catálogos, reglas) y definir qué adoptar y qué evitar en nuestro producto.
> **Fuente:** búsqueda en GitHub + lectura de código clonado en `~/Desktop/repositorios/aquachile-competencia/` (fuera de este repo, no versionado).

---

## 1. Resumen ejecutivo

1. Casi todos los repos recientes son el **mismo caso académico** (DSY1104 Full Stack II, Duoc UC, VcM): automatizar la solicitud de evaluación psicolaboral que hoy vive en Microsoft Forms + Planner + Power BI.
2. **Competencia real: 3 proyectos.** `xaxo1` (mismo stack y mismo alcance), `jesuscardenas` (más funcionalidades) y `Nan0-lol` (mejores reglas de negocio). El resto es UI, demo o esqueleto.
3. **Riesgo principal: parecernos.** Misma estructura de solicitudes, mismo Bootstrap, misma paleta corporativa y mismo origen ("generado con IA") que `xaxo1`. La diferenciación debe ser de **modelo de interacción y producto**, no de color.
4. **Brechas concretas nuestras:** Planner, sección de documentos en la ficha del candidato, campos del Forms real (CECO, unidad, descriptor, referido, referencias, modalidad), filtros de solicitudes y bloque "requiere atención" en el dashboard.
5. **Ventajas que ya tenemos y ellos no:** despliegue real (k3s + Cloudflare), Supabase con RLS, 4 roles con permisos, asistente con guardrails de PII, consentimiento y trazabilidad. Ninguno de los 10 es un producto en operación.

---

## 2. Metodología

- Búsquedas en GitHub: `aquachile`, `aqua-chile`, `aqua chile`, `aquachile in:name,description,readme`, ordenadas por `pushed_at`.
- Universo: **84 repositorios** entre variantes y duplicados.
- Criterio de "actualizado": último push dentro de las 2 semanas previas al corte.
- Se descartó explícitamente el repo propio (`bulletformyvalentinefan/AquaChileAPI`) y repos no relacionados (`AquaBloomSur2do/aquabloom-sur`, estudio de clorofila en lagos).
- Validación: no se leyó solo el README; se clonó y se revisó código (formularios, validaciones, esquema de datos, rutas).

---

## 3. Ranking de los 10 más actualizados

| # | Repositorio | Último commit | Commits 14d | Stack | Nivel |
|---|---|---|---|---|---|
| 1 | `DiegoDV16/AquaSeleccion` | 01-nov | 20 | React 18 + Vite + Bootstrap 5 + PHP 8.2 + MySQL | MVP funcional, 3 roles |
| 2 | `solaire27/ProyectoAquaChile` | 01-nov (push) / 02-oct (main) | 0 | React 19 + Spring Boot + JPA + JWT + Oracle SQL | Kanban + API |
| 3 | `xaxo1/ProyectoAquaChile` | 01-nov | 7 | React 18 + Express 5 + Supabase Postgres + JWT + Vitest | El más cercano al nuestro |
| 4 | `TaxzzH/FullStackII.Proyecto_AquaChile` | 31-oct | 0 | React + Vite (esqueleto) + documentos del caso | Solo docs/maqueta |
| 5 | `jesuscardenas-jacv1/Proyecto-AquaChile` | 31-oct | 8 | React + Express + SQLite + Drive/OneDrive + PDF | El más completo |
| 6 | `K4USTIC/AquaChile` | 31-oct | 4 | React + Vite + Vitest | Formulario + evaluación |
| 7 | `anibaldogamer/Proyecto_AquaChile` | 31-oct | 3 | React + Spring Boot/Postgres + modelo PowerDesigner | Trazabilidad |
| 8 | `maxipiri-py/Proyecto_AquaChile` | 31-oct | 4 | React + Vite + Oracle SQL | Informe estructurado |
| 9 | `Nan0-lol/AquaChile_Form` | 30-oct | 19 | React 19 + Tailwind + Express + SQLite + Nodemailer | Mejor validación |
| 10 | `isidora-ayala/Aquachile-psicolaboral` | 30-oct | 11 | React 19 + Bootstrap + Recharts + mock | UI/dashboard |

> Por `pushed_at` puro, el #7 sería `Matias-SR/AquaData` (31-oct), pero es **copia del proyecto de maxipiri** (mismos `Idea_proyecto.md`, `Base de datos/-- SCRIPT.sql`, `Codigo_Node.md`). Se omite para no duplicar.
> Inmediatamente después: `Potasio230/AquaChile` (30-oct), `14luxoo/proyect_AquaChile`, `ruke-duoc-uc/Aqua-Contratos`, `AjoloteHacker/Aqua-Registro`.

---

## 4. Fichas por repositorio

### 4.1 `xaxo1/ProyectoAquaChile` — competencia directa

**Stack:** React 18 + Vite + React Router 6 + Bootstrap 5; backend monolítico Node/Express 5 que sirve API y build; PostgreSQL en Supabase; JWT + bcrypt; Vitest + Testing Library + Supertest.

**Solución:** reemplaza el Microsoft Forms por un formulario público que **crea candidato y solicitud en un solo POST** (sin paso de triaje). Roles `analista` y `evaluador`, historial de etapas y dashboard.

**Modelo de datos (5 tablas):** `usuarios`, `candidatos`, `solicitudes`, `evaluaciones` (1:1 con solicitud), `historial_etapas`.

**Formulario y reglas:**
- Campos: nombre completo, correo, teléfono, cargo, familia de cargo, ubicación, origen (Interno/Externo), analista.
- `REGEX_TELEFONO = /^(\+?56)?9\d{8}$/` (celular chileno).
- Nombre ≥3 caracteres y solo letras/espacios.
- Evaluación: fecha, resultado del catálogo y **observaciones ≥20 caracteres**.
- Transiciones: **solo una etapa a la vez**; "agendada" exige evaluador y fecha de entrevista; "enviado" exige evaluación registrada.
- Etapas → estados: recibida = Pendiente; agendada/realizada = En proceso; enviado = Finalizada.

**Catálogos:** 7 familias de cargo (Profesional A, Profesional B C, Supervisor B, Jefatura, Técnico A, Técnico B C, Operario Calificado), 7 ubicaciones (Oficina Central, Planta Magallanes, Pargua PA, AM Melinka, Codihue, Planta Calbuco, Planta Cailín), resultados (Recomendado / con observaciones / No recomendado).

**Qué aporta:** su `validarCambioEtapa` y el historial de etapas son el estándar mínimo de guardrails de proceso.

**Riesgo:** misma estructura de pantallas de solicitudes y mismo stack → si copiamos formato, quedamos como clon.

---

### 4.2 `jesuscardenas-jacv1/Proyecto-AquaChile` — competencia en funcionalidad

**Stack:** React + Vite; Express + SQLite (sin ORM); JWT; 4 roles (`admin`, `analista`, `evaluador`, `jefatura`); `pdfkit`; capa de almacenamiento intercambiable local / OneDrive-SharePoint (Microsoft Graph) / Google Drive v3.

**Solución:** portal "Trabaja con nosotros" con **ofertas** (solo se publican las abiertas), postulación por oferta, bandeja de postulaciones, Planner, informe psicolaboral y administración.

**Formulario (réplica del Microsoft Forms real):**
- Autocompletado con `datalist`: al escribir un candidato registrado se completan correo y teléfono y se infiere el origen; al elegir cargo se completan **familia y descriptor**; al elegir ubicación se completa **unidad**.
- Campos: reclutador, fecha requerida, candidato, correo, teléfono, origen, **referido** (solo externos), cargo, familia, ubicación, **CECO**, **¿Requiere referencias? (Sí/No)**, CV, descriptor de cargo, **aspectos a indagar**, **modalidad de entrevista** (Teams / Presencial / Telefónica).
- **CECO: `/^[A-Z]\d{9}$/`** (ej. `A170010311`), obligatorio.
- Adjuntos: Word, Excel, PPT, PDF, imagen, video o audio, **hasta 10 MB**.
- Rate limit por IP en endpoints públicos.
- CV se sube en un segundo paso y solo mientras la postulación está en estado `Recibida`.

**Documentos (punto clave):** panel por solicitud con categorías **CV del candidato / Descriptor de cargo / Informe psicolaboral / Otros**, permisos por categoría y proveedor visible (Drive, OneDrive, local).

**Informe:** PDF que **excluye deliberadamente las observaciones clínicas**; solo dictamen y textos por resultado. Guardrail de confidencialidad bien resuelto.

**Métricas:** por mes, por familia, por resultado, **timing promedio solicitud→informe**, pendientes sin responsable.

**Administración:** pantalla con usuarios demo, **matriz rol → permisos**, catálogos y datos de prueba. Modelo ideal para nuestro README.

**Qué aporta:** fidelidad al Forms real, CECO, automatización por catálogos, documentos por categoría y PDF sin datos clínicos.

---

### 4.3 `Nan0-lol/AquaChile_Form` — competencia en reglas

**Stack:** React 19 + Vite + Tailwind con tokens propios; Express 5 + **`node:sqlite`** (no Supabase); Nodemailer en modo prueba (Ethereal); tests de servidor.

**Pantallas:** `/postular` (público), `/dashboard`, `/postulaciones` (bandeja de lo que llega del formulario web), `/solicitudes`, `/solicitudes/nueva`, `/solicitudes/:id`, `/candidatos`, `/candidatos/nuevo`, `/candidatos/:id`.

**No tiene Planner/Kanban:** usa pestañas por etapa con contador, filtros y un stepper de 4 pasos en el detalle.

**Dashboard:** 4 KPIs + bloque **"Requiere atención"** (postulaciones web por revisar, solicitudes sin responsable, "en curso hace más tiempo" con días de espera) + evaluaciones por mes (6 meses) + por familia + resultados.

**Bandeja de solicitudes:** búsqueda libre, familia, responsable (con "mis solicitudes"), desde/hasta, pestañas por etapa con conteo y **filtros persistidos en `sessionStorage`**. Columnas: Candidato · Cargo · Responsable · Solicitada · Etapa.

**Nueva solicitud:** tipo de candidato (nuevo/registrado), nombre, correo, celular con formateo, familia, cargo, ubicación (datalist), **unidad**, **CECO**, profesional responsable, **aspectos a indagar**, CV (PDF/DOCX ≤5 MB), descriptor de cargo.

**Reglas precisas:**
- `REGEX_CELULAR = /^(\+?56)?\s?9\s?\d{4}\s?\d{4}$/`, email ≤254, nombre 3–100.
- CECO `/^[A-Z0-9-]{1,20}$/`; fechas validadas de verdad (rechaza `2026-02-31`); rechazo de caracteres de control.
- Límites: `aspectosIndagar` 2000, `observaciones` 5000.
- **Honeypot antispam** (campo `sitioWeb` con label "No llenes este campo").
- CV solo PDF con **verificación de contenido real**, no de extensión.
- "Agendada" y "realizada" exigen fecha de entrevista; "informe enviado" exige resultado (si falta fecha de informe usa hoy); **entrevista ≤365 días** desde la solicitud; si un evaluador avanza sin responsable, **queda asignado a él**; todo cambio va a historial.
- Correos automáticos con escape HTML de todo lo escrito por el usuario.

**Qué aporta:** es el repo que más se puede traducir a reglas para nuestro backend.

**Nota de acceso:** no usa Supabase. Si se levanta solo el frontend, el login falla porque la API no está arriba. Requiere `node server.js` (puerto 3001) + `npm run dev`.

---

### 4.4 `ruke-duoc-uc/Aqua-Contratos` — variante de producto

**Stack:** React 19 + Vite + Bootstrap 5 + React Router 7 + Vitest; backend Express + SQLite (`node:sqlite`) con fallback JSON.

**Solución:** centraliza el proceso con **RUT validado por módulo 11**, estados (Pendiente / En proceso / Finalizado), 4 portales: público (`/`, `/empleados`, `/postular`), analista, evaluador, jefatura, y candidato.

**Datos:** usuarios con `candidatoId` (el postulante es también usuario), catálogos de plantas, comunas, evaluadores y familias de cargo.

**Validaciones:** RUT módulo 11 (cuerpo 7–9 dígitos, DV con K), edad calculada desde fecha de nacimiento, CV PDF/Word ≤10 MB.

**Qué aporta:** validación de RUT y el patrón "candidato como usuario" para un portal de postulante.

**Advertencia ética:** en pantallas se muestra el CV sin restricción visible. Es justo el antipatrón que debemos evitar: el nuestro debe exponer documentos por rol y con auditoría.

---

### 4.5 `Potasio230/AquaChile` — diseño y asistente

**Stack:** React 19 + Vite + CSS propio; backend FastAPI/Python con MongoDB Atlas o **SQLite local** (GridFS para CVs); scripts **Oracle PL/SQL** con trigger de auditoría; plantillas de correo HTML.

**Solución:** portal institucional con video, formulario de postulación, chatbot flotante **"Salmón"** (preguntas frecuentes, no IA generativa) y gestión interna básica.

**Datos de dominio interesantes:**
- Centros: Centro Melinka 04, Punta Johnson, Puqueldón, Piscicultura Calbuco, Río Pescado, Hollenberg, Planta Puerto Montt, Planta Natales, Oficina Corporativa Puerto Montt.
- Turnos: Jornada ordinaria, 7x7, 10x10, **14x14**.
- Cargos operativos: Operario de Centro de Cultivo, Operador de Pontón, Buzo Acuicultor, Técnico en Acuicultura, Jefe de Centro, Supervisor de Producción, Operador de Sala de Despiece, entre otros.
- Formulario: nombre, RUT, correo, teléfono, cargo, instalación/centro, localidad, analista, correo del analista, familia, área, turno, **fecha requerida para el informe**, observaciones, CV.

**Qué aporta:** el mejor diseño visual del grupo y el catálogo operativo real (centros, localidades, turnos).

**Debilidad:** su "asistente" son respuestas predeterminadas, no IA; y el dashboard es prácticamente inexistente.

---

### 4.6 `isidora-ayala/Aquachile-psicolaboral` — referencia de UI

**Stack:** React 19 + Vite + Bootstrap 5 + React Router 7 + Recharts + react-toastify + Vitest. Todo con servicios mock (`setTimeout`), sin backend.

**Pantallas:** landing, login por rol, dashboard con KPIs y 4 gráficos (estado, familia, mes, resultado), solicitudes, candidatos, evaluación y formulario público.

**Qué aporta:** referencia visual de dashboard y de `ProtectedRoute` por rol; datos mock para demos.

**Credenciales:** `analista@aquachile.cl` / `evaluador@aquachile.cl` / `admin@aquachile.cl`, clave `1234`.

---

### 4.7 `maxipiri-py/Proyecto_AquaChile` — modelo de informe

**Stack:** React + Vite; scripts SQL Oracle; sin backend real (localStorage).

**Aporte:** separa el registro clínico en **observaciones / fortalezas / aspectos de mejora** y `resultado_final` (Apto / Pendiente / No Apto), con `rut` y `estado_evaluacion`.

**También:** su `Idea_proyecto.md` fija el stack decidido por cátedra (React + Supabase Postgres + Supabase Auth + RLS + Google Forms + Apps Script + Drive + Edge Functions). Útil como contraste: nosotros cubrimos eso sin depender de Forms ni Drive.

---

### 4.8 `DiegoDV16/AquaSeleccion` — validación dual y consentimiento

**Stack:** React 18 + Vite + Bootstrap 5; PHP 8.2 sobre Apache (XAMPP); MySQL/MariaDB. No se levantó por requerir PHP + MySQL.

**Formulario público:** stepper de 3 pasos (Identificación → Postulación → CV y Validación).
- `fechaSolicitud` autogenerada, nombres, apellido paterno, apellido materno, correo, teléfono, familia → cargo (select dependiente desde endpoint PHP), comentarios, CV.
- CV: `pdf/doc/docx`, **≤5 MB**, nombre ≤255 caracteres; backend valida **MIME real por extensión**, renombra con `random_bytes(16)` y guarda fuera del webroot.
- Largos del servidor: nombres ≤50, apellidos ≤25, correo ≤50, teléfono ≤15, observaciones ≤500.
- **Consentimiento obligatorio** para postulantes externos; los internos se identifican con `idUsuario`.
- Modelo: `solicitudevaluacion.prioridad` (normal/alta) y `fechaAsignacion` separada de `fechaSolicitud`.

**Qué aporta:** el mejor ejemplo de validación cliente + servidor y de consentimiento de datos.

---

### 4.9 `solaire27/ProyectoAquaChile` — Kanban

**Stack:** React 19 + Spring Boot (JPA/Hibernate, Spring Security + JWT) + Oracle. No se levantó por requerir Java + Oracle XE.

**Aporte:** panel tipo **Kanban con HTML5 Drag & Drop** para mover solicitudes entre etapas; separación `estado` vs `etapa`; `URL_CV` como abstracción de almacenamiento.

**Advertencia:** apareció como "actualizado" por un push el 1-nov, pero el último commit en la rama principal es del 2-oct. No es fresco.

---

### 4.10 `anibaldogamer/Proyecto_AquaChile` — modelo formal

**Stack:** React + Spring Boot (webmvc, data-jpa, security, validation, PostgreSQL) + **modelo de datos en PowerDesigner** con dominios, tablas, FKs y script PostgreSQL.

**Aporte:** modelo entidad-relación formal y la trazabilidad de cambios de estado como requisito explícito. Roles ANALISTA / EVALUADOR / ADMIN.

---

### 4.11 Descartados y por qué

| Repositorio | Motivo |
|---|---|
| `TaxzzH/FullStackII.Proyecto_AquaChile` | Útiles solo los PDF del caso y la rúbrica; las 3 páginas son placeholders de 9 líneas |
| `K4USTIC/AquaChile` | Export de CodeSandbox roto: `package.json` apunta a `src/index.tsx` inexistente; login restringido a `@aquachile.com` (idea aprovechable) |
| `AjoloteHacker/Aqua-Registro` | App Android nativa (Kotlin/Compose/Room) para pre-chequeo de buzos: otro problema, no competencia web |
| `Matias-SR/AquaData` | Copia del proyecto de maxipiri |
| Repos de 1 commit o sin código | Sin solución que evaluar |

---

## 5. Consenso del dominio (catálogos y reglas reales)

1. **Etapas reales del Planner "Status Evaluaciones" (4):** Evaluación recibida → Entrevista agendada → Entrevista realizada → Informe enviado. Se mapean a 3 estados oficiales: Pendiente / En proceso / Finalizada.
2. **Familias de cargo (7, las del Excel de AquaChile):** Profesional A, Profesional B C, Supervisor B, Jefatura, Técnico A, Técnico B C, Operario Calificado. El Forms real añade Operario, Operario Calificado AM, Administrativo y Supervisor A (11 en total).
3. **Ubicaciones:** Oficina Central, Planta Magallanes, Pargua PA, AM Melinka, Codihue, Planta Calbuco, Planta Cailín.
4. **Unidades:** Corporativo, Industrial, Producción AM, Producción AD, Otros Producción.
5. **Resultados:** Recomendado / Recomendado con observaciones / No recomendado.
6. **CECO:** letra + 9 dígitos (`A170010311`). Campo recurrente en los catálogos reales y casi nadie lo valida bien.
7. **Campos del Forms original:** reclutador, fecha requerida, candidato, correo, teléfono, origen, referido, cargo, familia, ubicación/unidad, CECO, requiere referencias, CV, descriptor de cargo, aspectos a indagar.
8. **Adjuntos:** mayoría acepta `pdf/doc/docx`; límites de **5 MB** o **10 MB**; solo un proyecto valida el contenido real del PDF.
9. **Antifraude/abuso:** rate limit por IP, honeypot, consentimiento de datos y renombrado de archivos. Nadie tiene el paquete completo.
10. **Informe:** el mejor enfoque es PDF sin observaciones clínicas y dictamen separado del registro clínico.

---

## 6. Entorno local preparado (fuera del repo)

Carpeta: `~/Desktop/repositorios/aquachile-competencia/` (~1,4 GB, 7 repos clonados, dependencias instaladas y build verificado). Ahí hay un `README.md` con comandos.

| Incluido | Corre con | Credenciales |
|---|---|---|
| `xaxo1` | `docker compose up -d && npm run dev` (Postgres ya sembrado) | `paula.herrera@demo.cl` / `Aqua2026` |
| `jesuscardenas` | backend `npm start` + front `npm run dev` | `analista@aquachile.cl` / `AquaChile2026!` |
| `Nan0-lol` | `node server/server.js` + `npm run dev` | `admin` / `admin123` |
| `ruke-duoc` | backend `npm start` + front `npm run dev` | `analista@aquachile.cl` / `password123` |
| `Potasio230` | uvicorn + `npm run dev` (SQLite) | `rrhh@aquachile.demo` / `AquaChile2026` |
| `isidora` | `npm run dev` (mock) | `analista@aquachile.cl` / `1234` |
| `maxipiri` | `npm run dev` (localStorage) | `analista@demo.cl` / `demo1234` |

**Verificado sin levantar servidores:** `npm run build` OK en los 7 frontends; migraciones y semillas OK; `node --check` OK en las 4 APIs; puertos libres.

---

## 7. Apuntes de revisión manual

> Notas tomadas durante la revisión pantalla por pantalla (transcripción).

### 7.1 `xaxo1_ProyectoAquaChile`

- Proyecto muy parecido: cuidado, mismos resultados de la IA.
- La sección de solicitudes es igual a la nuestra; vamos a tener que pensar en cambiar el formato de presentación.
- Sacar información: cosas que piden en los formularios, lo mismo para apartados como "Nueva solicitud".
- Opinión: todo muy dashboard.

### 7.2 `jesuscardenas-jacv1_Proyecto-AquaChile`

- Proyecto muy dashboard, se centra en tener más gráficos, algo que carecemos. Mismo diseño tipo AquaChile: por lo visto todos están tomando la paleta de colores de AquaChile y usándola, cosa que no tenemos que hacer.
- **Punto peligroso:** tienen la sección de candidatos y dentro de eso una sección de **"Documentos"**, donde se guarda el CV, documentos y la planilla. Esto es algo que deberíamos representar en nuestra información de candidatos.
- **Filtro de solicitudes de evaluación:** buscar, estado, familia, psicóloga responsable, desde, hasta.
- Datos detallados que manejan: deberíamos tomarlos también.
- **Apartado de Planner:** es muy importante y ellos lo tienen; nosotros también deberíamos adaptarlo. El diseño es muy confuso y lleno de información.
- Datos de "Nueva solicitud": tomar datos de ese formulario.
- El apartado `/administracion` tiene información que deberíamos tener en cuenta en nuestros READMEs.

### 7.3 `Nan0-lol_AquaChile_Form`

- No pude acceder; creo que tienen todo en Supabase. Hay que revisar el código de este proyecto, evitando tests, `node_modules`, etc., ir directo al frontend y ver qué pantallas tienen, qué información de formularios, si tiene Planner, indexación. Se ve muy organizado, creo que tienen un buen diseño.

### 7.4 `ruke-duoc-uc_Aqua-Contratos`

- Nada nuevo; manejan mucha información, revisar eso.
- En pantallas solo vi que muestran el CV, lo cual no me parece muy ético.

### 7.5 `Potasio230`

- En diseño increíble. Dicen tener un asistente "Salmón" (tenemos que cambiar nuestra mascota).
- Su "asistente" no es IA, simplemente respuestas predeterminadas.
- En dashboard: nada, no tiene nada; no sé si estarán trabajando en otra rama. Solo el diseño.

### 7.6 `isidora-ayala` y `maxipiri-py`

- Nada; no interesan.

---

## 8. Correcciones y lecturas sobre esos apuntes

| Apunte | Lectura del código |
|---|---|
| `Nan0-lol` "tienen todo en Supabase" | **No.** Es Express 5 + `node:sqlite`. El login falla si solo se levanta el frontend: la API vive en `http://localhost:3001/api`. |
| `Nan0-lol` "si tiene Planner" | **No tiene Kanban.** Tiene pestañas por etapa + stepper en el detalle. |
| `Nan0-lol` "indexación" | No hay indexación de documentos; solo CV y descriptor por solicitud. |
| `jesuscardenas` "planilla" en Documentos | Las categorías reales son CV, descriptor de cargo, informe psicolaboral y "otros archivos". |
| `xaxo1` "mismos resultados de la IA" | Correcto en estructura y stack; el riesgo es de forma, no de código (ellos no usan IA en el producto). |
| `Potasio230` "no tiene dashboard" | Tiene `GET /api/dashboard/resumen` en el backend FastAPI, pero la UI no lo explota. |

---

## 9. Análisis competitivo

### 9.1 Quién es competencia real

| Proyecto | ¿Compite? | Por qué |
|---|---|---|
| `xaxo1` | **Sí, directa** | Mismo problema, mismo stack, mismo alcance, con tests y despliegue parcial |
| `jesuscardenas` | **Sí, en funcionalidad** | Más features de negocio (Forms real, documentos, Drive/OneDrive, PDF) |
| `Nan0-lol` | **Sí, en reglas** | Validaciones y reglas de proceso superiores |
| `ruke-duoc` | Parcial | Variante de producto (RUT, portales por rol) |
| `Potasio230` | Parcial | Diseño y catálogo operativo; asistente sin IA |
| `isidora`, `maxipiri` | No | Mock/localStorage, sin backend |
| `DiegoDV16`, `solaire27`, `anibaldogamer` | Parcial | Aportan piezas (validación, Kanban, modelo de datos) pero son otro stack/entregable |
| Resto | No | Esqueletos, duplicados o fuera de alcance |

### 9.2 Matriz comparativa

| Capacidad | Nuestro producto | xaxo1 | jesuscardenas | Nan0-lol |
|---|---|---|---|---|
| Portal público con CV | Sí | Sí (sin CV) | Sí | Sí (solo PDF) |
| Triaje de postulaciones web | Sí | No (crea directo) | Sí | Sí |
| Planner / Kanban | No | No | Sí | No |
| Documentos por categoría en candidato | No | No | **Sí** | No |
| CECO | No | No | **Sí** | Sí |
| Unidad / descriptor / referido / modalidad | Parcial | No | **Sí** | Parcial |
| RUT módulo 11 | No | No | No | No |
| Informe PDF sin datos clínicos | Parcial | No | **Sí** | No |
| Filtros avanzados de solicitudes | Parcial | Básicos | **Sí** | **Sí** |
| Dashboard "requiere atención" / timing | Parcial | No | Sí | **Sí** |
| Tests automatizados | Sí | Sí | Sí | Sí |
| Asistente IA con guardrails | **Sí** | No | No | No |
| Despliegue real (k3s/Cloudflare) | **Sí** | No | No (solo Pages demo) | No |
| Roles y permisos | 4 roles | 2 | 4 | 4 |

### 9.3 Ejes de diferenciación

1. **Modelo de interacción:** bandeja con panel lateral y planner limpio, en vez de tabla plana + pestañas + dashboard saturado.
2. **Marca con criterio:** usar la identidad AquaChile de forma institucional (logo real, tipografía, contraste AA), no el "tema teal genérico" que repiten todos.
3. **Asistente propio:** renombrar/reposicionar el nuestro para no colisionar con el "Salmón" de Potasio230 y dejar claro que es IA con guardrails, no respuestas fijas.
4. **Confidencialidad como feature:** documentos por rol con auditoría y PDF sin observaciones clínicas (supera a ruke, que muestra el CV a cualquiera).
5. **Operación real:** nosotros somos los únicos desplegados; eso debe estar visible en el pitch y en el README.

---

## 10. Brechas y plan propuesto

### P0 — Diferenciación (sin esto parecemos copia)

1. Rediseñar la bandeja de solicitudes: agrupación por etapa/prioridad, panel lateral, filtros persistidos.
2. Planner propio: 4 columnas, tarjeta mínima (candidato, cargo, días en etapa, responsable), drag & drop con confirmación y filtros por responsable/familia.
3. Renombrar el asistente y definir identidad visual y de voz.

### P1 — Paridad funcional con lo mejor de cada uno

4. **Documentos en la ficha del candidato** (CV, descriptor, informe, otros) con permisos por categoría y auditoría.
5. Campos faltantes del Forms: CECO, unidad, descriptor de cargo, referido, requiere referencias, fecha requerida de informe, modalidad, aspectos a indagar con límite.
6. Filtros de solicitudes: estado, familia, responsable, rango de fechas y "mis solicitudes".
7. Dashboard "requiere atención" + días en etapa + timing solicitud→informe.

### P2 — Reglas y documentación

8. Guardrails de transición: una etapa a la vez, sin responsable, sin resultado, entrevista ≤365 días.
9. Informe PDF sin observaciones clínicas + separación fortalezas / aspectos de mejora.
10. README con matriz **rol → permiso → pantalla**, catálogos y datos demo (modelo de `/administracion`).

---

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| Parecer copia de `xaxo1` | Cambiar formato de presentación (bandeja + planner), no solo colores |
| Paleta corporativa genérica repetida | Sistema de diseño propio con tokens y uso institucional de marca |
| Colisión de nombre/mascota con "Salmón" | Renombrar el asistente antes de exponer el producto |
| Exposición de CV | Permisos por categoría, consentimiento y auditoría (ya tenemos base) |
| Depender de Forms/Drive/Planner como los demás | Mantener la automatización dentro de la plataforma |

---

## 12. Anexo — búsquedas y criterios

```text
aquachile
aqua-chile
aqua chile
aquachile in:name,description,readme
sort: updated (pushed_at desc), per_page: 100
```

- Universo: 84 repositorios.
- Período de actualidad: 2 semanas previas al 2026-11-01.
- Excluidos: repo propio, proyectos sin relación (clorofila en lagos) y duplicados.
- Profundidad de revisión: README + árbol de archivos + formularios + validaciones + esquema de datos + rutas + pruebas (cuando existían).
