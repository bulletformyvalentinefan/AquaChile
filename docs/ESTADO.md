# Estado del producto

> **Fase actual:** implementación avanzada · demo M365 + agente (2026-11-23).  
> **Datos:** exclusivamente ficticios. No es un servicio real de empleo.

## 1. Resumen

El flujo principal está construido y funcionando en la demo: postulación pública con CV, triaje, solicitud, evaluación, Planner, SharePoint, correos, Teams, transcripción, informe Excel y agente del dashboard. Lo que queda es cerrar la brecha de producción: autenticación real, E2E, validación con un tenant definitivo y retención.

| Área | Estado | Evidencia |
|---|---|---|
| Postulación pública y triaje | Implementado | `PostularPage`, `PostulacionesPage`, módulo `postulaciones` |
| Candidatos y solicitudes | Implementado | `CandidatosPage`, `SolicitudesPage`, `SolicitudDetallePage` |
| Evaluaciones | Implementado | `EvaluacionSeccion`, módulo `evaluaciones` |
| Planner y SharePoint | Implementado | `PlannerPage`, `ArchivosPage`, módulo `m365` |
| Correos y notificaciones | Implementado | módulo `notificaciones`, Brevo, `.ics` |
| Teams, transcripción e informe IA | Implementado | `m365.worker`, `MOTOR_INFORME_IA.md` |
| Agente del dashboard | Implementado | `asistente/`, `backend/src/modules/asistente/`, `AsistentePage` |
| Requisiciones, perfiles y portal | Implementado (parcial) | módulo `s1`, portal de empleo |
| Expediente, auditoría y portal candidato | Implementado (parcial) | módulos `expediente`, `auditoria`, `portal` |
| Roles y sesión | Demo | `x-usuario-id`, sin contraseña |
| Despliegue k3s | Implementado | `k8s/`, `clusters/`, CI |

## 2. Agente del dashboard

- Chat interno para `admin`, `analista`, `evaluador` y `jefatura`, con catálogo y alcance separados por rol.
- Herramientas de lectura: personas, postulantes, solicitudes, fichas, carpetas, postulaciones, Planner, correos, indicadores, perfiles, catálogos y requisiciones.
- Herramientas de escritura con **Permitir/Denegar**: estado, Planner, responsable, aceptar/rechazar postulación, entrevista, correo, informes, evaluación en borrador, solicitud, requisiciones y datos adicionales.
- El evaluador solo opera sus solicitudes y nunca completa la evaluación desde el asistente; la jefatura solo gestiona sus requisiciones y no ve fichas ni PII.
- Propuestas con expiración de 10 minutos, idempotencia y auditoría.
- Conversaciones general, por persona y de nuevas postulaciones.
- El chat público sigue aislado, sin herramientas ni datos internos.

## 3. Pendiente para producción

1. **Autenticación real** (Entra ID/SSO o sesión firmada). Hoy el header `x-usuario-id` es de demo.
2. **Ownership por evaluador** en evaluaciones, documentos y cola de correos.
3. **Transacciones e idempotencia** en aceptar postulación y llamadas externas (Graph/Exchange).
4. **Validación con tenant M365 definitivo**: permisos, plantillas, transcripción y retención.
5. **E2E** del flujo completo y monitoreo de workers.
6. **Retención y borrado** de CV, transcripciones e informes.

## 4. Pruebas

- **76 archivos y 430 pruebas en verde** (2026-11-23).
- Backend: 33 archivos, 196 pruebas.
- Frontend: 36 archivos, 185 pruebas.
- Asistente: 7 archivos, 49 pruebas.

```bash
pnpm test
pnpm build
pnpm docs:check
```

## 5. Documentación vigente

- [README.md](README.md) · índice.
- [IMPLEMENTADO.md](IMPLEMENTADO.md) · evidencia.
- [arquitectura/ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) · arquitectura.
- [asistente/ARQUITECTURA.md](asistente/ARQUITECTURA.md) · agente.
- [producto-m365/PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) · Microsoft 365.
- [frontend/COBERTURA_TESTING.md](frontend/COBERTURA_TESTING.md) · pruebas.
- [archivo/README.md](archivo/README.md) · histórico y retirados.
