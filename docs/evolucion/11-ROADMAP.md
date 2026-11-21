# 11 · Roadmap de ejecución

> **Objetivo:** ordenar la construcción en slices demostrables. Cada slice tiene alcance, pantallas, datos, criterio de salida y demo. Sin esto, el plan se convierte en una lista de deseos.
>
> **Actualización 2026-11-20:** M365 Fases 1–3 ya están implementadas en Express. La primera vertical de S1 (requisiciones, perfiles, portal y postulación) y S2 (auditoría, expediente y portal del candidato) también está implementada. Lo que sigue en S6 es SSO, plantillas/cell mapping, validación de citas e importación delta.

---

## 1. Reglas

1. **Un slice, una demo.** Si no se puede mostrar, no está listo.
2. **Primero lo que desbloquea.** Auth, datos y expediente antes de IA.
3. **No se empieza un slice sin el anterior estable.**
4. **Cada slice deja tests y documentación.**
5. **Lo que no entra, se posterga explícitamente.**
6. **La demo se ensaya.**
7. **El video de respaldo se graba al cerrar cada slice.**

---

## 2. Calendario

| Slice | Foco | Duración | Demo |
|---|---|---|---|
| **S0** | Fundación | 2–3 semanas | Flujo completo con datos ficticios |
| **S1** | Reclutamiento | 4–6 semanas | Requisición → publicación → postulación → triaje |
| **S2** | Expediente | 4–6 semanas | Candidato postula → portal → expediente |
| **S3** | Evaluación | 6–8 semanas | Batería → resultados → informe PDF |
| **S4** | Entrevista y decisión | 4–6 semanas | Agenda → scorecard → dashboard |
| **S5** | Confianza | 4–6 semanas | Auditoría, retención, derechos |
| **S6** | IA y M365 | 8–12 semanas | Resumen, preguntas, borrador, Graph |

**Total:** 9–12 meses part-time; 6–8 meses full-time.

---

## 3. S0 · Fundación (2–3 semanas)

**Objetivo:** que la próxima demo no tenga vergüenza técnica.

**Alcance:**
- Auth real (password + sesión).
- Roles y permisos.
- Auditoría base.
- Storage abstracto (interfaz, aunque sea local).
- Expediente shell.
- Seed creíble.
- E2E del flujo actual.
- Video y runbook.

**Pantallas:**
- `/login` (cambio).
- `/panel` (mínimo).
- `/candidatos/:id` (expediente shell).
- `/administracion/usuarios` (mínimo).

**Datos:**
- `usuarios` con password.
- `sesiones`.
- `eventos_auditoria`.
- `documentos.storage_key` (nullable).

**Criterio de salida:**
- Sin sesión no se entra.
- Roles se validan en servidor.
- Cada acción deja evento.
- El flujo actual se muestra completo.
- Test E2E en verde.

**Demo:** 8 minutos con datos ficticios y video de respaldo.

**Riesgos:** auth mal hecha; no subestimar migración.

---

## 4. S1 · Reclutamiento (4–6 semanas)

**Objetivo:** que una vacante nazca, se apruebe, se publique y reciba postulaciones.

**Alcance:**
- Requisiciones.
- Perfil de cargo.
- Portal de empleo.
- Postulación ligada a vacante.
- Triaje.
- Comunicación de recibido.

**Pantallas:**
- `/requisiciones`, `/requisiciones/nueva`, `/requisiciones/:id`.
- `/empleos`, `/empleos/:id`.
- `/postular/:vacanteId`, `/postular/confirmacion`.
- `/postulaciones`, `/postulaciones/:id`.
- `/administracion/perfiles`.

**Datos:**
- `plantas`, `familias_cargo`, `cargos`, `perfiles_cargo`.
- `requisiciones`, `requisicion_aprobaciones`.
- `postulaciones` extendida.
- `consentimientos`.
- `plantillas_mensaje`, `mensajes`.

**Criterio de salida:**
- Se crea una requisición y se aprueba.
- Se publica y aparece en `/empleos`.
- Un candidato postula y consiente.
- El analista triaja y convierte.
- El candidato recibe confirmación.

**Demo:** requisición → publicación → postulación → triaje.

**Riesgos:** permisos de jefatura; duplicados; correo.

---

## 5. S2 · Expediente (4–6 semanas)

**Objetivo:** que el candidato y el equipo vean todo en un solo lugar.

**Alcance:**
- Expediente único.
- Timeline.
- Documentos en storage.
- Portal del candidato.
- Comunicaciones.
- Notas internas.

**Pantallas:**
- `/candidatos/:id` (expediente completo).
- `/mi-postulacion/:token`.
- `/mi-postulacion/:token/consentimiento`.
- `/mi-postulacion/:token/derechos`.
- `/procesos`, `/procesos/:id`.
- `/archivos`.

**Datos:**
- `solicitudes` extendida.
- `documentos` con `storage_key`.
- `documento_versiones`.
- `eventos_auditoria`.
- `mensajes`.

**Criterio de salida:**
- El candidato ve su estado.
- El equipo ve timeline.
- Un documento no se descarga sin permiso.
- El candidato puede ejercer derechos.

**Demo:** candidato postula → recibe link → ve estado → equipo ve expediente.

**Riesgos:** storage; tokens; permisos.

---

## 6. S3 · Evaluación (6–8 semanas)

**Objetivo:** que la evaluación sea el corazón del producto.

**Alcance:**
- Integración con proveedor de tests (o mock).
- Batería por perfil.
- Asignación y aplicación.
- Resultados.
- Interpretación.
- Informe PDF.
- Dos versiones.

**Pantallas:**
- `/evaluaciones`, `/evaluaciones/:id`.
- `/evaluaciones/:id/aplicar` (candidato).
- `/informes`, `/informes/:id`.
- `/informes/:id/pdf`.

**Datos:**
- `tests`, `evaluacion_tests`, `resultados_tests`.
- `evaluaciones` extendida.
- `informes`, `informe_versiones`.
- `decisiones`.

**Criterio de salida:**
- Asignar batería genera link.
- El resultado llega al expediente.
- El psicólogo interpreta.
- Se genera PDF.
- La versión cliente no muestra datos clínicos.

**Demo:** perfil → batería → resultados → interpretación → PDF.

**Riesgos:** proveedor; formato de resultados; aprobación.

---

## 7. S4 · Entrevista y decisión (4–6 semanas)

**Objetivo:** comparar con el mismo criterio y decidir con evidencia.

**Alcance:**
- Agenda.
- Kit de entrevista.
- Scorecard.
- Comparador.
- Dashboard.
- Alertas.

**Pantallas:**
- `/entrevistas`, `/entrevistas/:id`.
- `/panel` (dashboard).
- `/estadisticas` (analítica).

**Datos:**
- `entrevistas`, `scorecards`, `scorecard_items`.
- `decisiones`.
- Vistas/consultas de métricas.

**Criterio de salida:**
- Se agenda sin correos.
- Scorecard obligatorio.
- El dashboard muestra time-to-hire y SLA.
- La jefatura ve su alcance.

**Demo:** agenda → entrevista → scorecard → dashboard.

**Riesgos:** calendario; permisos; métricas.

---

## 8. S5 · Confianza (4–6 semanas)

**Objetivo:** poder demostrar que el proceso es justo y legal.

**Alcance:**
- Auditoría completa.
- RLS.
- Retención.
- Derechos.
- Política de privacidad.
- Export de expediente.
- Panel de administración.

**Pantallas:**
- `/administracion`, `/administracion/auditoria`, `/administracion/retencion`.
- `/mi-postulacion/:token/derechos`.

**Datos:**
- `eventos_auditoria` completa.
- `solicitudes_derecho`.
- `politicas_retencion`.

**Criterio de salida:**
- Se responde “qué datos tienen de mí”.
- Se borra con evidencia.
- Se ve quién accedió a un informe.
- RLS probado.

**Demo:** auditoría → derechos → borrado.

**Riesgos:** legal; RLS; migración.

---

## 9. S6 · IA y M365 (8–12 semanas)

**Objetivo:** diferenciación y piloto.

**Estado 2026-11-20:** M365 lectura/escritura, Teams, transcripción e informes Excel ya están implementados. Quedan SSO, plantillas/cell mapping, validación de citas e importación delta.

**Alcance:**
- Resumen CV.
- Brechas.
- Preguntas.
- Borrador de informe con citas.
- Auditoría de IA.
- SSO/M365 (si hay piloto).
- SharePoint/Planner/Teams (opcional).

**Pantallas:**
- Botones en expediente, entrevista e informe.
- `/administracion/integraciones`.

**Datos:**
- `interacciones_ia`, `prompts_version`.
- `integraciones`, `outbox`.
- `documentos.storage_key` (SharePoint si aplica).

**Criterio de salida:**
- 0 fugas de PII.
- 0 recomendaciones.
- Citas válidas.
- Ahorro medible.
- M365 solo si TI aprueba.

**Demo:** resumen → preguntas → borrador → aprobación.

**Riesgos:** costo; proveedor; permisos; alucinación.

---

## 10. Corte demo para la próxima instancia

Si el tiempo aprieta, el corte mínimo ganable es **S0 + una vertical de S1/S2/S3**:

- Auth real.
- Seed creíble.
- Requisición.
- Postulación.
- Expediente.
- Evaluación simulada.
- Informe PDF.
- Dashboard mínimo.
- Bloqueo de IA.
- Video de respaldo.

**No intentes mostrar todo el roadmap.** Muestra un caso completo.

---

## 11. Asignación sugerida

| Persona | S0 | S1 | S2 | S3 | S4 | S5 | S6 |
|---|---|---|---|---|---|---|---|
| **Vicente** | Auth, arquitectura, frontend | Portal, requisiciones | Expediente, portal | Evaluación, informe | Dashboard | Auditoría | IA, M365 |
| **Nicolás** | API, tests, migraciones | Requisiciones, triaje | Documentos, API | Tests, resultados | Entrevistas | RLS, derechos | Integraciones |
| **Jeremy** | Datos, migraciones, seed | Catálogos, perfiles | Storage, docs | Informe, PDF | Métricas | Retención, auditoría | M365, datos |

**Regla:** cada uno tiene un frente, pero todos prueban.

---

## 12. Riesgos del roadmap

| Riesgo | Mitigación |
|---|---|
| El equipo no alcanza | Cortar S6; priorizar S0–S3 |
| Proveedor de tests no responde | Mock provider + interfaz |
| M365 no se aprueba | No bloquear; dejar después |
| Auth mal hecha | Revisión y tests |
| Deuda de migraciones | Migraciones pequeñas y probadas |
| Demo falla | Video + seed + runbook |
| Burnout | Slices, descanso, alcance realista |

---

## 13. Criterio de cierre de cada slice

- [ ] Código mergeado.
- [ ] Tests verdes.
- [ ] Migración aplicada en staging.
- [ ] Documentación actualizada.
- [ ] Demo ensayada.
- [ ] Video grabado.
- [ ] Changelog.
- [ ] Issues cerrados.
