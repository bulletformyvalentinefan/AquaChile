# 12 · Qué no construir

> **Objetivo:** proteger el foco. Cada “no” es una decisión de producto, no una carencia. Si alguien pide una de estas features, la respuesta está aquí.

---

## 1. Lo corporativo que no entra

| Feature | Por qué no | Alternativa |
|---|---|---|
| **Nómina** | Otro producto; Buk/Talana lo dominan; alto riesgo legal | Integrar o exportar |
| **Control de asistencia** | No es reclutamiento | Integrar |
| **Beneficios** | No es reclutamiento | Integrar |
| **Onboarding completo** | No es el núcleo psicolaboral | Checklist básico + handoff |
| **HRIS** | No somos sistema de registro de empleados | Integrar |
| **Bolsa de empleo masiva** | Requiere red, ventas y datos | Integrar portales |
| **Base de millones de CVs** | No es el juego; costo y privacidad | Talent pool propio |
| **Multiposting** | Muchas integraciones; poco valor diferencial | Integrar portales |
| **Sourcing/hunting** | No es el problema | Integrar LinkedIn/portales |
| **Background checks** | Regulación y operación | Integrar proveedor |
| **Firma electrónica avanzada** | Legal y operativo | Integrar proveedor |
| **Facturación y planes** | No hay venta aún | Postergar |
| **Multi-tenant** | Complejidad prematura | Single-tenant |
| **Marketplace** | No es el negocio | No |
| **BI avanzado** | 5 KPIs accionables bastan | Export CSV |
| **App nativa** | Web mobile-first basta | PWA |
| **Chatbot para todo** | La IA debe asistir, no reemplazar | Salmi contextual |

---

## 2. Lo que parece “profesional” pero no lo es

| Feature | Por qué no | Qué hacer |
|---|---|---|
| **Tests psicométricos propios** | Requiere validación, normas, psicometristas y años | Integrar EB Metrics/Kokoro/Evaluar/Hirint |
| **Scoring de video** | Sesgo, regulación, reputación | Entrevista humana |
| **Emociones/mirada/ansiedad** | EU AI Act lo prohíbe en trabajo; datos sensibles | No |
| **Ranking automático** | Decide por humanos; opaco | Evidencia + comparación |
| **Auto-rechazo** | Riesgo legal y ético | Revisión humana |
| **Perfilamiento sensible** | Discriminación | Excluir |
| **Análisis en vivo de entrevistas** | Teams no lo permite; costo y consentimiento | Post-entrevista |
| **Excel cell mapping ahora** | Graph app-only no soporta escritura | Después |
| **SharePoint sin permisos validados** | Requiere `Sites.Selected` y aprobación de TI | Solo cuando TI autorice |
| **Planner sin polling** | Sin webhooks; se usa sync cada 60 s | Polling |
| **SSO Entra ahora** | Depende de TI y piloto | Auth propia |
| **WhatsApp ahora** | Proveedor, costo, consentimiento | Después |

---

## 3. Sobre-ingeniería

| Tentación | Por qué no | Alternativa |
|---|---|---|
| Microservicios | 3 personas, bajo volumen | Monolito modular |
| Kafka/Redis | No se necesita | Postgres + outbox |
| Event sourcing completo | Complejidad | Eventos de auditoría |
| CQRS | No se necesita | Consultas SQL |
| Kubernetes operator | No se necesita | k3s + manifests |
| Design system propio | Tiempo | Tailwind + componentes |
| App móvil | Duplicación | Web responsive |
| GraphQL | No se necesita | REST |
| Multi-región | No se necesita | Una región |
| Blockchain | No | No |
| Gamificación profunda | No es el problema | Nada |

---

## 4. Lo que se integra, no se construye

| Capacidad | Proveedor |
|---|---|
| Identidad | Auth propia → Supabase Auth/Entra |
| Storage | SharePoint (implementado) |
| Correo | Exchange `Mail.Send` (implementado) |
| WhatsApp | Meta Cloud API/Twilio |
| Calendario | Microsoft Teams (implementado) |
| Tests | EB Metrics/Kokoro/Evaluar/Hirint |
| Firma | DocuSign/Adobe |
| Background | Proveedor local |
| PDF | HTML → PDF server-side |
| LLM | OpenRouter/OpenAI/Anthropic |
| Monitoreo | Sentry/OpenTelemetry |
| CI/CD | GitHub Actions |

---

## 5. Respuestas a pedidos frecuentes

| Pedido | Respuesta |
|---|---|
| “¿Pueden hacer nómina?” | “No; integramos con Buk/Talana.” |
| “¿Pueden poner tests propios?” | “No; integramos un proveedor validado.” |
| “¿Pueden analizar video?” | “No; por sesgo y regulación.” |
| “¿Pueden rankear automáticamente?” | “No; mostramos evidencia y el humano decide.” |
| “¿Pueden hacer multi-tenant?” | “Después del piloto.” |
| “¿Pueden integrar Teams en vivo?” | “No; Teams no expone transcripción en vivo.” |
| “¿Pueden escribir Excel?” | “Sí, más adelante, con OBO delegado.” |
| “¿Pueden hacer app?” | “Web mobile-first.” |
| “¿Pueden hacer BI?” | “Export CSV y 5 KPIs.” |
| “¿Pueden facturar?” | “Después del piloto.” |

---

## 6. Regla final

Si una feature:

- no cierra un expediente,
- no reduce trabajo manual,
- no reduce riesgo legal,
- no se puede demostrar en 8 minutos,
- o un proveedor ya la hace mejor,

**no se construye.**
