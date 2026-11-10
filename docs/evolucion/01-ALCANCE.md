# 01 · Alcance de la evolución

> **Objetivo:** definir con precisión qué se mantiene, qué se cambia, qué se recorta y qué se agrega. Sin este documento, el equipo construye de más.

---

## 1. La decisión

La siguiente versión no es un rediseño completo ni un MVP nuevo. Es una **evolución controlada** del producto actual hacia un expediente psicolaboral profesional.

**Lo que cambia de fondo:**

- El objeto central deja de ser la “solicitud” y pasa a ser el **expediente** (candidato + postulación + evaluación + informe).
- El flujo empieza antes: **requisición y perfil de cargo**.
- El flujo termina después: **informe aprobado y comunicación**.
- La evaluación deja de ser un campo de texto y pasa a ser **batería + resultados + interpretación**.
- La confianza deja de ser un pendiente y pasa a ser **auth, auditoría, storage y retención**.
- El dashboard deja de ser 4 números y pasa a ser **tiempo, SLA, conversión y alertas**.

**Lo que no cambia:**

- El stack: React + Vite + TypeScript + Tailwind + Express + PostgreSQL/Supabase.
- El despliegue: k3s + GHCR + Cloudflare + Flux.
- El asistente Salmi y sus guardrails.
- La regla de datos ficticios hasta que exista un piloto real.
- El foco en Chile y en el proceso psicolaboral.

---

## 2. Filtro de decisión

Cada feature se evalúa con estas cinco preguntas:

1. **¿Resuelve un paso del expediente psicolaboral?** Si no, se descarta o se integra.
2. **¿Un equipo de 3 personas puede mantenerlo?** Si no, se posterga.
3. **¿Se puede demostrar en 8 minutos?** Si no, no es prioridad.
4. **¿Reduce trabajo manual o riesgo legal?** Si no, es adorno.
5. **¿Un ATS/suite ya lo hace mejor?** Si sí, se integra.

**Regla:** si la respuesta a la 1 es “no” y a la 5 es “sí”, no se construye.

---

## 3. Matriz de alcance

### 3.1 Se mantiene (con cambios)

| Elemento actual | Qué se mantiene | Qué cambia |
|---|---|---|
| Landing pública | Identidad y aviso de datos ficticios | Agrega portal de empleo y buscador |
| `/postular` | Formulario y consentimiento | Se liga a una vacante y agrega knockout |
| `/login` | Acceso interno | Auth real, no solo correo |
| `/postulaciones` | Triaje | Motivo de rechazo, duplicados, comunicación |
| `/candidatos` | Listado y búsqueda | Filtros, expediente, timeline |
| `/solicitudes` | Lista operativa | Se convierte en `/procesos` |
| `/planner` | Tablero de 4 etapas | SLA, filtros, permisos, historial |
| `/archivos` | Documentos | Storage privado, versiones, retención |
| `/estadisticas` | Gráficos | Filtros, export, métricas nuevas |
| `/asistente` | Salmi | Nuevos casos de uso con aprobación |
| Roles | admin, analista, evaluador, jefatura | Se agrega `candidato`; `evaluador` pasa a “Psicólogo/a” |
| Documentos | CV, entrevista, informe | Se agregan versiones, retención y auditoría |

### 3.2 Se recorta

| Elemento | Decisión | Motivo |
|---|---|---|
| `/solicitudes/nueva` | **Eliminar** | La solicitud nace de una requisición o de un candidato, no de una pantalla suelta |
| `/solicitudes/:id` | **Eliminar como pantalla** | Se fusiona en `/candidatos/:id` (expediente) |
| Formulario de evaluación como texto | **Reemplazar** | Pasa a evaluación con batería y resultados |
| Dashboard de 4 KPIs como única vista | **Reemplazar** | Pasa a dashboard accionable con SLA |
| Estadísticas sin filtros | **Reemplazar** | Filtros, export y rol |
| `bytea` como storage definitivo | **Reemplazar** | Storage de objetos con URLs firmadas |
| RLS sin políticas | **Reemplazar** | RBAC + RLS + auditoría |
| Multi-tenant, facturación, planes | **Postergar** | No es necesario para el piloto |
| M365/Graph como dependencia | **Postergar** | Se integra cuando haya piloto |

### 3.3 Se agrega

| Módulo | Feature | Prioridad |
|---|---|---|
| Requisiciones | Crear, aprobar, publicar, cerrar | Ahora |
| Perfil de cargo | Competencias, batería, preguntas, versión | Ahora |
| Portal de empleo | Listado, detalle, búsqueda, postulación | Ahora |
| Portal del candidato | Estado, consentimiento, documentos, derechos | Ahora |
| Expediente | Timeline, documentos, evaluación, informe | Ahora |
| Evaluación | Batería, resultados, interpretación | Ahora |
| Entrevistas | Agenda, kit, scorecard | Siguiente |
| Informes | Borrador, aprobación, PDF, dos versiones | Ahora |
| Comunicaciones | Correo transaccional, plantillas, recordatorios | Ahora |
| Dashboard | KPIs, SLA, alertas, filtros | Ahora |
| Auditoría | Log de accesos y cambios | Ahora |
| Retención | Política y purga | Ahora |
| IA | Resumen CV, preguntas, borrador con citas | Siguiente |
| Integraciones | Tests, correo, calendario | Ahora/Siguiente |
| M365 | SSO, SharePoint, Planner, Teams | Después |

### 3.4 Se posterga

| Elemento | Cuándo | Por qué |
|---|---|---|
| Oferta y onboarding completo | Después | No es el núcleo psicolaboral |
| WhatsApp/SMS | Siguiente | Alto valor operativo, pero requiere proveedor |
| SSO Entra ID | Siguiente | Depende de TI del piloto |
| SharePoint/Graph | Después | Complejidad y permisos |
| Teams/transcripciones | Después | Solo con piloto real |
| Multi-tenant | Después | Complejidad prematura |
| Facturación/planes | Después | No hay venta aún |
| App nativa | No | Web mobile-first basta |
| Marketplace | No | No es el negocio |

### 3.5 Se descarta

| Elemento | Motivo |
|---|---|
| Nómina, asistencia, beneficios | Otro producto; Buk/Talana lo dominan |
| Bolsa de empleo masiva | Requiere red y ventas |
| Base de millones de CVs | No es el juego |
| Tests psicométricos propios | Requiere validación y normas |
| Scoring de video/emoción | Sesgo, regulación y reputación |
| Background checks | Regulación y operación |
| CRM para agencias | Otro mercado |
| BI avanzado | 5 KPIs accionables bastan |
| Chatbot para todo | La IA debe asistir, no reemplazar |

---

## 4. Límites del producto

### 4.1 Límites funcionales

- Una empresa por instalación (no multi-tenant en esta etapa).
- Un proceso por postulación; un candidato puede tener varias postulaciones.
- Una evaluación por postulación (con múltiples tests).
- Un informe por evaluación (con versiones).
- No se automatiza la decisión de contratación.
- No se aplican tests propios; se integran.
- No se gestiona nómina ni contratación.

### 4.2 Límites de datos

- Solo datos ficticios hasta que exista contrato y consentimiento.
- No se usan datos reales en desarrollo.
- No se usan CVs reales en prompts.
- No se almacenan datos clínicos sin acceso restringido.
- No se guardan datos personales más allá de la retención definida.

### 4.3 Límites de IA

- No decide, no rankea, no puntúa personas.
- No infiere emociones, salud, origen, religión, política, orientación sexual ni discapacidad.
- No usa video ni audio para scoring.
- No reemplaza la interpretación del psicólogo.
- No inventa experiencia; si no hay evidencia, lo dice.

### 4.4 Límites de operación

- Un equipo de 3 personas.
- Presupuesto de demo: USD 0–50/mes.
- Sin soporte 24/7.
- Sin SLA comercial hasta el piloto.
- Sin certificaciones ISO/SOC 2 en esta etapa.

---

## 5. Criterios de éxito

La evolución se considera lograda cuando:

- [ ] Un candidato postula desde el móvil, consiente y ve su estado.
- [ ] Un analista crea una requisición, la publica y triaja postulaciones.
- [ ] Un psicólogo asigna una batería, ve resultados y registra interpretación.
- [ ] Un evaluador agenda una entrevista y completa un scorecard.
- [ ] Se genera un informe PDF con dos versiones y aprobación.
- [ ] El dashboard muestra time-to-hire, SLA y alertas.
- [ ] La auditoría registra accesos y cambios.
- [ ] Un usuario sin permiso no accede a datos clínicos.
- [ ] El flujo completo se demuestra en 8 minutos.
- [ ] La suite de tests sigue en verde.

---

## 6. Lo que no se promete

- Que el producto reemplace a Buk, Talana o Workday.
- Que los tests sean propios.
- Que la IA decida.
- Que M365 esté integrado en esta etapa.
- Que haya multi-tenant o facturación.
- Que haya certificaciones de seguridad.
- Que haya soporte 24/7.
- Que esté listo para datos personales reales sin contrato.

---

## 7. Relación con los documentos M365

| Documento M365 | Qué aplica ahora | Qué se posterga |
|---|---|---|
| `PRODUCTO_M365.md` | Principios de fuente de verdad, outbox, auditoría, worker, HITL | Go/Graph, SharePoint, Planner, Teams, Entra ID |
| `MOTOR_INFORME_IA.md` | Citas, JSON schema, evidencia insuficiente, aprobación humana | VTT, Excel, pipeline completo |
| `ACCESO_M365_AQUACHILE.md` | Nada todavía | Solicitud de accesos al piloto |
| `CHECKLIST_ETAPA2.md` | Nada todavía | Bloqueantes de la integración real |
| `M365_REFERENCIA_TECNICA.md` | Referencia para decisiones futuras | Implementación |

Ver [`09-M365.md`](09-M365.md) para el detalle.
