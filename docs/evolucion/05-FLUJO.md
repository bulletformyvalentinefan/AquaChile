# 05 · Flujo end-to-end y estados

> **Objetivo:** describir cómo se mueve un caso desde que nace la necesidad hasta que se cierra, con actores, estados, SLA y reglas.

---

## 1. Flujo actual (resumen)

```
Postulación pública → Triaje → Candidato + Solicitud → Evaluación manual → Planner → Documentos → Dashboard
```

**Problemas:**
- No hay requisición ni aprobación.
- No hay perfil de cargo.
- No hay portal del candidato.
- No hay batería de tests.
- No hay entrevista estructurada.
- No hay informe.
- No hay comunicaciones.
- No hay auditoría ni retención.

---

## 2. Flujo objetivo

```
Requisición → Aprobación → Perfil → Publicación → Postulación → Triaje
→ Expediente → Evaluación → Entrevista → Decisión → Informe → Comunicación → Cierre
```

### 2.1 Etapas, actores y SLA

| # | Etapa | Actor principal | Entrada | Salida | SLA sugerido |
|---|---|---|---|---|---|
| 1 | Requisición | Jefatura | Necesidad de vacante | Requisición borrador | — |
| 2 | Aprobación | RRHH / jefatura | Requisición | Requisición aprobada | 2 días |
| 3 | Perfil | RRHH + psicólogo | Requisición | Perfil versionado | 2 días |
| 4 | Publicación | Analista | Perfil | Vacante publicada | 1 día |
| 5 | Postulación | Candidato | Vacante | Postulación recibida | — |
| 6 | Triaje | Analista | Postulación | Aceptada/rechazada | 2 días |
| 7 | Expediente | Analista | Postulación aceptada | Proceso creado | 1 día |
| 8 | Evaluación | Psicólogo | Proceso | Resultados + interpretación | 5 días |
| 9 | Entrevista | Psicólogo/jefatura | Evaluación | Scorecard | 5 días |
| 10 | Decisión | Comité | Evidencia | Recomendación | 2 días |
| 11 | Informe | Psicólogo | Decisión | PDF aprobado | 2 días |
| 12 | Comunicación | Analista | Informe | Candidato informado | 1 día |
| 13 | Cierre | Analista | Todo | Proceso cerrado | — |

**Total objetivo:** 15–20 días hábiles para un proceso estándar.

---

## 3. Máquinas de estado

### 3.1 Requisición

```
borrador → pendiente_aprobacion → aprobada → publicada → cerrada
                                      ↓
                                  cancelada
```

| Estado | Quién puede | Acción |
|---|---|---|
| `borrador` | Jefatura, analista | Editar, enviar a aprobación |
| `pendiente_aprobacion` | Aprobador | Aprobar, rechazar, devolver |
| `aprobada` | Analista | Publicar, cancelar |
| `publicada` | Analista | Cerrar, pausar |
| `cerrada` | Analista | Archivar |
| `cancelada` | Analista | Archivar |

**Reglas:**
- No se publica sin perfil aprobado.
- No se aprueba sin headcount y responsable.
- Un rechazo exige motivo.
- Un cambio de headcount requiere nueva aprobación.

### 3.2 Postulación

```
recibida → en_triaje → aceptada → convertida
                  ↓
              rechazada
```

| Estado | Quién | Acción |
|---|---|---|
| `recibida` | Analista | Revisar |
| `en_triaje` | Analista | Aceptar, rechazar, pedir info |
| `aceptada` | Sistema | Crear candidato + proceso |
| `convertida` | Analista | Abrir expediente |
| `rechazada` | Analista | Comunicar |

**Reglas:**
- Aceptar es transaccional.
- Rechazar exige motivo.
- Un candidato existente se reutiliza.
- El candidato recibe comunicación.

### 3.3 Proceso / Expediente

```
nuevo → en_evaluacion → en_entrevista → en_informe → cerrado
   ↓           ↓               ↓             ↓
cancelado   cancelado       cancelado      cancelado
```

| Estado | Quién | Acción |
|---|---|---|
| `nuevo` | Analista | Asignar psicólogo |
| `en_evaluacion` | Psicólogo | Asignar tests, interpretar |
| `en_entrevista` | Psicólogo/jefatura | Agendar, completar scorecard |
| `en_informe` | Psicólogo | Redactar, aprobar |
| `cerrado` | Analista | Comunicar, archivar |
| `cancelado` | Analista | Archivar |

**Reglas:**
- No se avanza sin la etapa anterior completa.
- Un proceso cancelado no se reabre sin autorización.
- El estado se calcula desde eventos, no se edita a mano.

### 3.4 Evaluación

```
asignada → en_progreso → completada → interpretada
```

| Estado | Quién | Acción |
|---|---|---|
| `asignada` | Psicólogo | Enviar link |
| `en_progreso` | Candidato | Rendir tests |
| `completada` | Sistema | Notificar |
| `interpretada` | Psicólogo | Registrar interpretación |

**Reglas:**
- Sin consentimiento no se asigna.
- Un test vencido se reasigna.
- Un test completado no se borra; se versiona.
- La interpretación es humana.

### 3.5 Entrevista

```
propuesta → agendada → realizada → scorecard_completado
                ↓
             no_show
```

| Estado | Quién | Acción |
|---|---|---|
| `propuesta` | Analista | Enviar opciones |
| `agendada` | Candidato/entrevistador | Confirmar |
| `realizada` | Entrevistador | Completar scorecard |
| `scorecard_completado` | Sistema | Notificar |
| `no_show` | Entrevistador | Reprogramar o cancelar |

**Reglas:**
- No se agenda sin disponibilidad.
- No se avanza sin scorecard.
- El candidato recibe recordatorio.

### 3.6 Informe

```
borrador → en_revision → aprobado → enviado → archivado
```

| Estado | Quién | Acción |
|---|---|---|
| `borrador` | Psicólogo | Editar |
| `en_revision` | Psicólogo | Revisar |
| `aprobado` | Psicólogo | Generar PDF |
| `enviado` | Analista | Compartir |
| `archivado` | Admin | Retención |

**Reglas:**
- Sin interpretación no hay borrador.
- Sin aprobación no se envía.
- La versión cliente no incluye datos clínicos.
- Cada versión queda archivada.

---

## 4. Handoffs

| Desde | Hacia | Qué se transfiere | Notificación |
|---|---|---|---|
| Jefatura | Analista | Requisición aprobada | Correo + panel |
| Analista | Psicólogo | Proceso con perfil y consentimiento | Correo + panel |
| Psicólogo | Jefatura | Entrevista agendada | Correo + calendario |
| Jefatura | Psicólogo | Scorecard | Panel |
| Psicólogo | Analista | Informe aprobado | Correo + panel |
| Analista | Candidato | Estado / informe / rechazo | Correo + portal |

**Regla:** cada handoff deja un evento en el timeline y una notificación.

---

## 5. Casos borde

| Caso | Comportamiento |
|---|---|
| Candidato se retira | Estado `retirado`; se conserva el expediente; se notifica |
| Candidato no se presenta | `no_show`; se ofrece reprogramar; se registra |
| Test vencido | Se reasigna; se conserva el anterior |
| Test incompleto | Se permite reintento según política |
| Postulación duplicada | Se detecta por correo; se reutiliza candidato |
| Requisición cancelada | Postulaciones se cierran; se comunica |
| Informe rechazado | Vuelve a `borrador` con comentario |
| Consentimiento revocado | Se detiene el tratamiento; se evalúa retención |
| Solicitud de derechos | Se registra, se responde en plazo |
| Usuario desactivado | Pierde acceso; sus datos se conservan |
| Integración caída | Se encola; se reintenta; se avisa |
| LLM caído | Fallback; se permite modo manual |

---

## 6. Métricas por etapa

| Etapa | Métrica | Cómo se calcula |
|---|---|---|
| Requisición | Tiempo a aprobación | `aprobada_en - creada_en` |
| Publicación | Tiempo a publicar | `publicada_en - aprobada_en` |
| Postulación | Tasa de finalización | `postulaciones_completas / iniciadas` |
| Triaje | Tiempo de triaje | `triada_en - recibida_en` |
| Evaluación | Tasa de completitud | `tests_completos / asignados` |
| Evaluación | Tiempo de interpretación | `interpretada_en - completada_en` |
| Entrevista | Tiempo a agenda | `agendada_en - solicitud_en` |
| Entrevista | No-show | `no_show / agendadas` |
| Informe | Tiempo de informe | `aprobado_en - entrevista_en` |
| Proceso | Time-to-hire | `cerrado_en - requisicion_aprobada_en` |
| Proceso | SLA | `etapas_dentro_de_plazo / etapas_totales` |

---

## 7. Reglas transversales

1. Toda transición valida rol y estado.
2. Toda transición deja evento.
3. Toda transición notifica al siguiente responsable.
4. No se borra evidencia; se archiva.
5. No se avanza sin completar la etapa.
6. No se evalúa sin consentimiento.
7. No se envía informe sin aprobación.
8. No se cierra sin comunicación.
9. No se reabre sin autorización.
10. No se usa IA para decidir.

---

## 8. Criterios de aceptación

- [ ] Cada etapa tiene estado, responsable y SLA.
- [ ] No se puede saltar una etapa.
- [ ] Cada handoff notifica.
- [ ] El timeline refleja el flujo real.
- [ ] Los casos borde están cubiertos.
- [ ] Las métricas se calculan desde eventos.
- [ ] El flujo completo se puede demostrar en 8 minutos.
