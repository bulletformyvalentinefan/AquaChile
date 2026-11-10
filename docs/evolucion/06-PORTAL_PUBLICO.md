# 06 · Portal público y portal del candidato

> **Objetivo:** definir qué cambia en la web pública, cómo postula un candidato, qué ve después y qué datos se recogen. Mobile-first, bajo roce y con consentimiento.

---

## 1. Hoy

| Ruta | Qué hace | Problema |
|---|---|---|
| `/` | Landing con vacantes estáticas | No hay búsqueda ni detalle |
| `/postular` | Formulario suelto | No está ligado a una vacante |
| — | No hay portal del candidato | El candidato no sabe en qué va |
| — | No hay consentimiento versionado | Riesgo legal |
| — | No hay comunicación | Silencio post-postulación |

---

## 2. Objetivo

```
Landing → Empleos → Detalle → Postular → Confirmación
                                      ↓
                              Portal del candidato
                              (estado, documentos, derechos)
```

---

## 3. Landing (`/`)

**Propósito:** presentar la empresa, explicar el proceso y llevar a las vacantes.

**Secciones:**
1. Hero con propuesta de valor.
2. Aviso de datos ficticios (mientras sea demo).
3. Vacantes destacadas (3–6).
4. Cómo es el proceso (4 pasos).
5. Testimonios o cultura (opcional).
6. CTA “Ver todas las vacantes”.
7. Footer con privacidad, términos y contacto.

**Cambios:**
- Botón principal “Ver empleos” en lugar de “Postular”.
- Las vacantes salen de la base, no de un archivo estático.
- Si no hay vacantes, mensaje claro y CTA a postulación espontánea (opcional).

**No incluye:**
- Video corporativo.
- Blog.
- Multilenguaje.

---

## 4. Portal de empleo (`/empleos`)

**Propósito:** que el candidato encuentre una vacante relevante.

**Elementos:**
- Buscador por texto.
- Filtros: planta, familia, cargo, modalidad.
- Orden: más recientes, más antiguas.
- Tarjetas: cargo, planta, familia, fecha, estado.
- Paginación o “cargar más”.

**Estados:**
- Vacío: “No hay vacantes abiertas. Vuelve pronto.”
- Error: “No pudimos cargar las vacantes. Reintentar.”
- Carga: skeleton.

**Reglas:**
- Solo se muestran vacantes publicadas.
- No se muestran datos internos (presupuesto, responsable, headcount).
- La vacante cerrada no aparece.

---

## 5. Detalle de vacante (`/empleos/:id`)

**Propósito:** explicar el cargo y convertir.

**Elementos:**
- Título.
- Planta/ubicación.
- Familia.
- Descripción.
- Requisitos.
- Beneficios (si existen).
- Proceso (etapas).
- Aviso de datos.
- Botón “Postular”.

**Reglas:**
- No se promete plazo ni resultado.
- No se muestran datos del cliente interno.
- Si la vacante está cerrada, se muestra “Vacante cerrada” y un CTA a empleos.

---

## 6. Postulación (`/postular/:vacanteId`)

**Propósito:** capturar al candidato en menos de 3 minutos.

### 6.1 Estructura

**Paso 1 · Datos**
- Nombre completo.
- Correo.
- Teléfono.
- Comuna/ciudad (opcional).
- ¿Cómo te enteraste? (fuente).

**Paso 2 · CV**
- Archivo PDF/DOCX (máx. 5 MB).
- O enlace (opcional).
- Aviso de que se usa para el proceso.

**Paso 3 · Preguntas**
- Knockout (ej. “¿Tienes disponibilidad para turnos?”).
- Experiencia relevante.
- Expectativa de renta (opcional; solo si el cargo lo permite).

**Paso 4 · Consentimiento**
- Checkbox explícito.
- Texto con finalidad, plazo, derechos y contacto.
- No premarcado.

**Paso 5 · Confirmación**
- Código de referencia.
- Link al portal.
- Correo de confirmación.

### 6.2 Reglas

- Mobile-first, una columna.
- Guardar y continuar (opcional).
- Validación en cliente y servidor.
- Sin consentimiento no se envía.
- Honeypot y rate limit.
- Detección de duplicado por correo.
- El CV se guarda privado.

### 6.3 Estados

- Enviando.
- Error de validación.
- Error de servidor.
- Confirmado.

### 6.4 No incluye

- Tests en el formulario.
- Video.
- Firma.
- Pago.

---

## 7. Confirmación (`/postular/confirmacion`)

**Propósito:** cerrar el momento con claridad.

**Elementos:**
- “Recibimos tu postulación.”
- Código.
- Qué sigue.
- Link al portal.
- Aviso de que no es una oferta ni una revisión inmediata.
- Contacto.

---

## 8. Portal del candidato (`/mi-postulacion/:token`)

**Propósito:** que el candidato no tenga que llamar.

**Acceso:** link tokenizado por correo, con expiración. Alternativa: cuenta simple con magic link. **No** se requiere contraseña en esta etapa.

### 8.1 Secciones

1. **Estado actual:** “Recibida”, “En revisión”, “Evaluación”, “Entrevista”, “Informe”, “Cerrada”.
2. **Timeline simplificado:** hitos, no eventos internos.
3. **Próximos pasos:** qué falta y quién contacta.
4. **Documentos:** CV cargado, consentimiento.
5. **Consentimiento:** ver, descargar, revocar.
6. **Derechos:** acceso, rectificación, supresión, oposición.
7. **Contacto:** canal de RRHH.

### 8.2 Reglas

- No muestra notas internas.
- No muestra resultados clínicos.
- No muestra otros candidatos.
- No permite editar la postulación (salvo datos de contacto).
- El link expira.
- Cada acceso se registra.

### 8.3 Estados

- Link inválido/expirado.
- Postulación cerrada.
- Postulación retirada.
- Sin novedades.

---

## 9. Consentimiento y derechos

### 9.1 Consentimientos

| Finalidad | Cuándo | Contenido |
|---|---|---|
| Postulación | Al enviar | Quién trata, para qué, plazo, derechos |
| Tests psicológicos | Antes de aplicar | Instrumento, qué mide, quién ve, plazo |
| Referencias | Antes de contactar | A quién y para qué |
| Procesos futuros | Opcional | Guardar CV para futuras vacantes |
| Comunicaciones | Al enviar | Canal y preferencia |

**Regla:** cada consentimiento tiene versión, fecha, texto y evidencia. No se premarca.

### 9.2 Derechos

- **Acceso:** descargar expediente.
- **Rectificación:** corregir datos.
- **Supresión:** borrar cuando no haya obligación legal.
- **Oposición:** negarse a ciertos tratamientos.
- **Portabilidad:** formato legible.
- **Bloqueo:** mientras se resuelve.

**Flujo:** formulario → registro → plazo → respuesta → evidencia.

---

## 10. Comunicaciones

| Evento | Canal | Contenido |
|---|---|---|
| Postulación recibida | Correo | Confirmación + código + link |
| Cambio de etapa | Correo | Estado y siguiente paso |
| Entrevista | Correo + calendario | Fecha, modalidad, link |
| Recordatorio | Correo | 24 h antes |
| Rechazo | Correo | Mensaje respetuoso y motivo general |
| Informe enviado | Correo | Cierre del proceso |
| Solicitud de derechos | Correo | Acuse y plazo |

**Reglas:**
- Plantillas aprobadas.
- Sin datos sensibles en el correo.
- El candidato puede optar por no recibir.
- Todo mensaje queda registrado.

---

## 11. Mobile-first

- Una columna.
- Botones de 44 px.
- Inputs con `inputmode` correcto.
- Sin zoom.
- Carga rápida.
- Progreso visible.
- Guardar y continuar.
- Mensajes de error claros.

**Prueba:** 360 px, 4G, un pulgar.

---

## 12. SEO y accesibilidad

- Títulos y meta descripciones por vacante.
- URLs legibles.
- `JobPosting` schema (opcional).
- Contraste AA.
- Labels.
- Navegación por teclado.
- Foco visible.
- Texto alternativo.

---

## 13. Qué no se muestra

- Presupuesto.
- Headcount.
- Responsable interno.
- Notas.
- Resultados de tests.
- Informe clínico.
- Datos de otros candidatos.
- Datos personales en URLs.

---

## 14. Criterios de aceptación

- [ ] Un candidato encuentra una vacante y postula en menos de 3 minutos.
- [ ] Sin consentimiento no se envía.
- [ ] El CV queda privado.
- [ ] El candidato recibe confirmación y link.
- [ ] El portal muestra estado sin datos internos.
- [ ] El candidato puede ejercer derechos.
- [ ] La página funciona en 360 px.
- [ ] La vacante cerrada no aparece.
- [ ] El correo no incluye datos sensibles.
