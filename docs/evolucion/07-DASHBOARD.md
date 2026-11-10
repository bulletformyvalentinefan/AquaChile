# 07 · Dashboard y analítica

> **Objetivo:** convertir el dashboard de 4 KPIs en una herramienta de decisión: qué requiere atención, dónde se atasca el proceso y cómo va la operación.

---

## 1. Hoy

### `/panel`

Cuatro indicadores:
- Total candidatos.
- Pendientes.
- En proceso.
- Finalizadas.

**Problemas:**
- No dice qué hacer.
- No muestra tiempo.
- No muestra SLA.
- No muestra fuente.
- No distingue rol.
- No se puede filtrar.

### `/estadisticas`

Gráficos de:
- Solicitudes por mes.
- Embudo por etapa.
- Por familia.
- Por responsable.
- Resultados.
- Postulaciones.
- Cargos.
- Documentos.

**Problemas:**
- Sin filtros.
- Sin export.
- Sin tiempo.
- Sin rol.
- Sin alertas.

---

## 2. Principios

1. **Una pantalla, una decisión.** El dashboard responde “¿qué hago ahora?”.
2. **5 KPIs accionables > 30 gráficos.**
3. **Todo se calcula desde eventos**, no desde campos manuales.
4. **Cada rol ve su alcance.**
5. **Los datos se pueden exportar.**
6. **Los números deben cuadrar con el expediente.**

---

## 3. Dashboard por rol

### 3.1 Admin / RRHH

**Pregunta:** ¿cómo va la operación?

**KPIs:**
- Requisiciones abiertas.
- Procesos activos.
- Time-to-hire promedio.
- Cumplimiento de SLA.
- Informes pendientes de aprobación.

**Bloques:**
- “Requiere atención”.
- Embudo.
- Tendencia mensual.
- Carga por responsable.
- Fuente de postulaciones.
- Resultados.

### 3.2 Analista

**Pregunta:** ¿qué tengo que hacer hoy?

**KPIs:**
- Postulaciones por triar.
- Procesos sin responsable.
- Entrevistas por agendar.
- Documentos faltantes.
- SLA en riesgo.

**Bloques:**
- Bandeja priorizada.
- Próximas acciones.
- Candidatos estancados.

### 3.3 Psicólogo

**Pregunta:** ¿qué evaluaciones e informes tengo pendientes?

**KPIs:**
- Evaluaciones asignadas.
- Tests por vencer.
- Interpretaciones pendientes.
- Informes por aprobar.
- Entrevistas de la semana.

**Bloques:**
- Agenda.
- Pendientes.
- Casos con evidencia incompleta.

### 3.4 Jefatura

**Pregunta:** ¿cómo van mis vacantes?

**KPIs:**
- Mis requisiciones abiertas.
- Candidatos en proceso.
- Entrevistas pendientes.
- Informes por revisar.
- Días desde la requisición.

**Bloques:**
- Mis vacantes.
- Candidatos finalistas.
- Siguiente acción.

---

## 4. KPIs y definiciones

| KPI | Definición | Fórmula | Meta |
|---|---|---|---|
| **Requisiciones abiertas** | Aprobadas/publicadas sin cerrar | `count(requisiciones where estado in (...))` | — |
| **Postulaciones por triar** | Recibidas sin decisión | `count(postulaciones where estado = recibida)` | 0 al final del día |
| **Procesos activos** | No cerrados | `count(procesos where estado != cerrado)` | — |
| **Time-to-hire** | Días desde requisición aprobada hasta cierre | `avg(cerrado_en - aprobada_en)` | < 20 días |
| **Time-in-stage** | Días promedio por etapa | `avg(salida - entrada)` | Según SLA |
| **Cumplimiento SLA** | % de etapas dentro del plazo | `etapas_ok / etapas_total` | > 90% |
| **Tasa de conversión** | % que avanza por etapa | `avanzan / entran` | Mejorar 10% |
| **Tasa de finalización de postulación** | % que termina el formulario | `completas / iniciadas` | > 80% |
| **Tasa de completitud de tests** | % que termina la batería | `completos / asignados` | > 85% |
| **Tiempo de informe** | Horas desde entrevista hasta PDF | `aprobado_en - entrevista_en` | < 48 h |
| **Tasa de aceptación de oferta** | % ofertas aceptadas | `aceptadas / enviadas` | > 80% |
| **Fuente de contratación** | Canal que originó al contratado | `count by fuente` | — |
| **Carga por responsable** | Procesos activos por persona | `count by responsable` | Equilibrada |
| **Calidad de hire** | Evaluación post-ingreso | Encuesta | > 4/5 |

**Nota:** las metas son referenciales; se ajustan con datos reales.

---

## 5. “Requiere atención”

Bloque prioritario, ordenado por urgencia:

| Alerta | Condición | Acción |
|---|---|---|
| Requisición sin aprobar | > 2 días en `pendiente_aprobacion` | Aprobar o devolver |
| Postulación sin triar | > 2 días en `recibida` | Triar |
| Proceso sin responsable | `responsable_id is null` | Asignar |
| Evaluación sin asignar | > 1 día en `nueva` | Asignar psicólogo |
| Test por vencer | < 24 h | Recordar |
| Tests incompletos | > 5 días | Reasignar |
| Entrevista sin agendar | > 3 días | Agendar |
| Scorecard pendiente | > 1 día después de entrevista | Completar |
| Informe sin aprobar | > 2 días en `en_revision` | Aprobar |
| Documento faltante | Requerido y ausente | Solicitar |
| Consentimiento vencido | Sin consentimiento vigente | Renovar |
| SLA en riesgo | > 80% del plazo | Escalar |

**Regla:** cada alerta tiene responsable y acción.

---

## 6. Gráficos

| Gráfico | Qué responde | Tipo |
|---|---|---|
| Embudo | ¿Dónde se pierden candidatos? | Barras horizontales |
| Tendencia | ¿Mejoramos o empeoramos? | Línea mensual |
| Time-in-stage | ¿Dónde se atasca? | Barras por etapa |
| Carga por responsable | ¿Quién está sobrecargado? | Barras |
| Fuente | ¿Qué canal funciona? | Torta o barras |
| Resultados | ¿Qué proporción es recomendada? | Torta |
| Familia/cargo | ¿Qué perfiles son más difíciles? | Barras |
| SLA | ¿Cumplimos? | Medidor o barras |

**Regla:** cada gráfico tiene tooltip, leyenda y filtro.

---

## 7. Filtros

Globales:
- Período (últimos 30/90/365 días, rango).
- Planta.
- Familia.
- Cargo.
- Responsable.
- Estado.

Persistencia:
- En URL (`searchParams`) para compartir.
- En `sessionStorage` para la sesión.

---

## 8. Exportación

- CSV por tabla.
- PDF de dashboard (opcional).
- Excel de proceso (opcional).

**Regla:** el export respeta permisos y no incluye datos clínicos innecesarios.

---

## 9. Fuentes de datos

| Dato | Fuente |
|---|---|
| Requisiciones | `requisiciones` |
| Postulaciones | `postulaciones` |
| Procesos | `solicitudes` (concepto “proceso”) |
| Evaluaciones | `evaluaciones` + `evaluacion_tests` |
| Entrevistas | `entrevistas` + `scorecards` |
| Informes | `informes` |
| Eventos | `eventos_auditoria` |
| SLA | Cálculo desde eventos |

**Regla:** no se usan campos manuales para métricas que se pueden derivar de eventos.

---

## 10. Cambios en `/estadisticas`

- Mantener gráficos actuales.
- Agregar filtros.
- Agregar time-to-hire y time-in-stage.
- Agregar SLA.
- Agregar fuente.
- Agregar export.
- Agregar alcance por rol.
- Unificar con `/panel` (misma fuente).

---

## 11. Criterios de aceptación

- [ ] El dashboard responde “¿qué hago ahora?” en 10 segundos.
- [ ] “¿Dónde se atasca?” en 2 clics.
- [ ] Cada rol ve solo su alcance.
- [ ] Los números cuadran con el expediente.
- [ ] Los filtros se comparten por URL.
- [ ] El export respeta permisos.
- [ ] Las alertas tienen responsable y acción.
- [ ] No hay gráficos decorativos.
