# 13 · Decisiones abiertas

> **Objetivo:** cerrar las decisiones que bloquean el diseño. Cada una tiene opciones, recomendación, responsable y fecha límite. Cuando se cierra, se registra en un ADR y se actualiza este documento.

---

## 1. Tabla de decisiones

| ID | Decisión | Opciones | Recomendación | Responsable | Límite | Estado |
|---|---|---|---|---|---|---|
| D01 | Autenticación | Propia / Supabase Auth / Entra ID | Propia con argon2 + sesión; SSO después | Vicente | S0 | Abierta |
| D02 | Proveedor de tests | EB Metrics / Kokoro / Evaluar / Hirint | Interfaz + mock; evaluar 2 y elegir | Vicente + Jeremy | S3 | Abierta |
| D03 | Storage | Supabase Storage / S3 / R2 / SharePoint | SharePoint para archivos; Postgres solo metadatos | Jeremy | S2 | Implementada (retención pendiente) |
| D04 | Correo | Resend / Postmark / SES | Resend por DX; Postmark si hay entregabilidad | Nicolás | S2 | Abierta |
| D05 | Calendario | ICS / Google / Microsoft Graph | ICS + correo ahora; Graph después | Nicolás | S4 | Abierta |
| D06 | Acceso del candidato | Token / cuenta / magic link | Tokenizado con expiración | Vicente | S2 | Implementada (token) |
| D07 | Tabla de procesos | Renombrar `solicitudes` / mantener | Mantener tabla; UI “Proceso” | Jeremy | S1 | Abierta |
| D08 | KPIs del dashboard | 4 / 8 / 15 | 5: time-to-hire, SLA, pendientes, conversión, fuente | Vicente | S4 | Abierta |
| D09 | M365 ahora o después | Fases 1–3 ahora / SSO y plantillas después | Lectura y escritura en Express; SSO, cell mapping e importación delta después | Vicente | S6 | Fases 1–3 implementadas |
| D10 | Proveedor LLM | OpenRouter free / paid / otro | Paid/ZDR para datos reales; free solo sintético | Vicente | S6 | Abierta |
| D11 | Retención | 12/24/36/60 meses | 12 CV, 24 postulación, 36 auditoría; legal revisa | Jeremy | S5 | Abierta |
| D12 | Roles | Mantener / agregar / renombrar | Mantener `evaluador`; agregar `candidato`; `auditor` opcional | Vicente | S0 | Abierta |
| D13 | Nombre del producto | AquaChile / marca propia | AquaChile para académico; marca propia para comercial | Equipo | S1 | Abierta |
| D14 | Multi-tenant | Ahora / después | Después | Vicente | S6 | Abierta |
| D15 | Generación de PDF | Cliente / servidor / servicio | Servidor con HTML template | Nicolás | S3 | Abierta |
| D16 | WhatsApp | Ahora / después | Después; alto valor operativo | Nicolás | S6 | Abierta |
| D17 | Aprobación de requisición | 1 paso / 2 pasos / finanzas | 2 pasos: jefatura → RRHH | Vicente | S1 | Parcial (1 paso implementado) |
| D18 | Informe: dos versiones | Sí / no | Sí: clínica y cliente | Psicólogo | S3 | Abierta |
| D19 | Seed de demo | Ficticio / real | Ficticio, con nombres y CV de prueba | Jeremy | S0 | Abierta |
| D20 | Video de respaldo | Sí / no | Sí, obligatorio por slice | Equipo | S0 | Abierta |

---

## 2. Detalle de las decisiones críticas

### D01 · Autenticación

**Problema:** hoy la sesión es un correo sin contraseña; cualquiera con un UUID puede entrar.

**Opciones:**
- **Propia:** argon2 + sesión + cookies; control total; más código.
- **Supabase Auth:** rápido; dependencia; curva.
- **Entra ID:** ideal para AquaChile; requiere TI y piloto.

**Recomendación:** propia para S0, con interfaz para SSO futuro. Si el tiempo aprieta, Supabase Auth.

**Consecuencia:** sin esto, no hay producto profesional.

### D02 · Proveedor de tests

**Problema:** construir tests propios es inviable; integrar uno requiere contrato y API.

**Opciones:**
- EB Metrics (Chile, Abili-T/Personali-T).
- Kokoro (LATAM, 65+ tests, integraciones).
- Evaluar (ATS + tests, LATAM).
- Hirint (catálogo, ciencia).

**Recomendación:** definir una interfaz `ProveedorTests` con implementación mock para la demo. Evaluar EB Metrics y Kokoro; elegir el que tenga API, precio y soporte.

**Consecuencia:** el mock permite avanzar sin bloquear.

### D03 · Storage

**Problema:** `bytea` no escala ni cumple retención.

**Opciones:**
- Supabase Storage (si ya se usa Supabase).
- S3 (AWS).
- R2 (Cloudflare, costo).
- SharePoint (si el piloto usa Microsoft 365).

**Decisión:** SharePoint para los archivos y Postgres solo para metadatos, enlace y texto extraído.

**Consecuencia:** los documentos dependen de SharePoint; falta retención, auditoría de accesos e importación delta.

### D07 · Tabla de procesos

**Problema:** `solicitudes` es el nombre actual; el concepto nuevo es “proceso”.

**Opciones:**
- Renombrar tabla (riesgoso).
- Mantener tabla y cambiar UI.

**Recomendación:** mantener `solicitudes`, agregar campos, llamar “Proceso” en la UI.

**Consecuencia:** menos migración, menos riesgo.

### D09 · M365

**Problema:** la arquitectura M365 propone Go + Graph; el producto actual es Express.

**Opciones:**
- Implementar todo ahora.
- Implementar lectura y escritura ahora, y dejar SSO/plantillas después.
- Postergar todo al piloto.
- Reescribir en Go.

**Decisión:** lectura y escritura en Express + worker Node; SSO, plantillas/cell mapping e importación delta quedan después.

**Consecuencia:** el producto gana lectura real de Planner, SharePoint y Teams, escritura de carpetas/tareas/correo, reuniones de Teams, transcripciones e informes Excel. Sin datos simulados: sin tenant y app registration, la API devuelve un error claro. Falta validar con un tenant real y aprobar los permisos de TI/Seguridad.

### D10 · LLM

**Problema:** los free tiers no son aptos para PII.

**Opciones:**
- Free (solo sintético).
- Paid con ZDR.
- Proveedor local.

**Recomendación:** free para demo; paid/ZDR para piloto.

**Consecuencia:** costo controlado y cumplimiento.

### D11 · Retención

**Problema:** la ley no fija todos los plazos; hay que definirlos.

**Opciones:** 6/12/24/36/60 meses.

**Recomendación:** 12 CV no seleccionado, 24 postulación cerrada, 36 auditoría, 60 informes de contratados; validar con legal.

**Consecuencia:** política de privacidad y purga.

### D12 · Roles

**Problema:** hoy hay 4 roles; el candidato no existe y el evaluador es el psicólogo.

**Opciones:** mantener, agregar, renombrar.

**Recomendación:** mantener `evaluador` (etiqueta Psicólogo/a), agregar `candidato`, `auditor` opcional.

**Consecuencia:** compatibilidad y claridad.

### D15 · PDF

**Problema:** el informe debe verse bien y ser reproducible.

**Opciones:** cliente, servidor, servicio.

**Recomendación:** servidor con HTML template (Puppeteer/Playwright) y CSS de impresión.

**Consecuencia:** PDF consistente, versionado.

---

## 3. Cómo se cierra una decisión

1. Se discute en 10 minutos.
2. Se elige una opción.
3. Se escribe un ADR de 1 página en `docs/adr/`.
4. Se actualiza esta tabla.
5. Se refleja en el código.
6. Se avisa al equipo.

---

## 4. Decisiones ya tomadas

| Fecha | Decisión | Contexto |
|---|---|---|
| 2026-10-28 | Reemplazar Go por Express | El equipo priorizó entrega y mantenibilidad |
| 2026-11-01 | Datos ficticios hasta piloto | Privacidad y legal |
| 2026-11-05 | Asistente con guardrails | IA responsable |
| 2026-11-10 | Producto de nicho, no ATS genérico | Foco |
| 2026-11-10 | No tests propios; integrar | Viabilidad |
| 2026-11-10 | No video/emoción | Ética y regulación |
| 2026-11-19 | M365 Fase 1 de lectura en Express | Evitar reescritura en Go; validar con tenant cuando exista |
| 2026-11-19 | M365 Fases 2–3 de escritura y flujo | Outbox/worker, Teams, transcripción e informes Excel |
| 2026-11-20 | S1/S2 iniciales | Requisiciones, portal, expediente y notificaciones |

---

## 5. Decisiones que no se toman ahora

- Multi-tenant.
- Facturación.
- Certificaciones.
- Expansión LATAM.
- Marketplace.
- App nativa.
- Onboarding completo.
- Nómina.

**Regla:** no se decide lo que no se necesita para el siguiente slice.
