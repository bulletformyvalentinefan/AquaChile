# Estado del producto

> **Fase actual:** producto en operación controlada · M365 + agente + agenda · validación de carga 2026-11-27.
>
> **Datos:** el entorno actual usa datos sintéticos. No es un servicio oficial de empleo ni está habilitado para PII real.

## 1. Resumen

El flujo principal está construido y funcionando: postulación pública con CV, triaje, solicitud, evaluación, Planner, SharePoint, correos, Teams, transcripción, informe Excel, agenda con Google Calendar y agente del dashboard. La brecha pendiente ya no es funcional: es de producción, autenticación, límites compartidos, workers y observabilidad.

| Área | Estado | Evidencia |
|---|---|---|
| Postulación pública y triaje | Implementado | `PostularPage`, `PostulacionesPage`, módulo `postulaciones`; filtro por cargo del catálogo, familia y palabras clave del CV |
| Candidatos y solicitudes | Implementado | `CandidatosPage`, `SolicitudesPage`, `SolicitudDetallePage` |
| Evaluaciones | Implementado | `EvaluacionSeccion`, scorecard por competencias, módulo `evaluaciones` |
| ATS básico | Implementado | Cierre con resultado, knockout, origen/campaña, métricas y triaje con CV |
| Planner y SharePoint | Implementado | `PlannerPage`, `ArchivosPage`, módulo `m365` |
| Correos y notificaciones | Implementado | módulo `notificaciones`, `avisos`, Brevo, `.ics`, campanita y preferencias |
| Google Calendar | Implementado | conexión por usuario en `Ajustes`, evento del organizador al agendar, enlace guardado en la solicitud |
| Teams, transcripción e informe IA | Implementado | `m365.worker`, `MOTOR_INFORME_IA.md` |
| Agente del dashboard | Implementado | `asistente/`, `backend/src/modules/asistente/`, `AsistentePage`; 4 roles |
| Requisiciones, perfiles y portal | Implementado (parcial) | módulo `s1`, portal de empleo; perfiles administrados por admin y jefatura |
| Expediente, auditoría y portal candidato | Implementado (parcial) | módulos `expediente`, `auditoria`, `portal` |
| Roles y sesión | Implementado | Correo + contraseña (scrypt) y token firmado; `x-usuario-id` solo dev/test; Salmi con alcance por rol |
| Despliegue k3s | Implementado | `k8s/`, `clusters/`, Jenkins, Zot y Flux |

## 2. Agente del dashboard

- Chat interno para `admin`, `analista`, `evaluador` y `jefatura`, con herramientas filtradas por rol.
- Herramientas de lectura: personas, fichas, carpetas, postulaciones, Planner, correos, indicadores y evaluadores.
- Herramientas de escritura con **Permitir/Denegar**: estado, Planner, responsable, aceptar/rechazar postulación, entrevista, correo e informes.
- Propuestas con expiración de 10 minutos, idempotencia y auditoría.
- Conversaciones generales y por persona; la bandeja de postulaciones se consulta desde el chat general.
- El chat público sigue aislado, sin herramientas ni datos internos.
- El texto de la respuesta no repite tablas ni listas de resultados: el detalle queda en la tarjeta de la herramienta.
- El borrador del chat se conserva por usuario e hilo al navegar por el dashboard.
- El worker de reuniones usa el reporte de asistencia de Teams para cerrar la etapa con inicio/fin reales y avisar cuando la transcripción está disponible.

## 3. Capacidad observada

Prueba real contra el entorno desplegado el 2026-11-27, con datos sintéticos y desde una sola IP de prueba:

| Escenario | Resultado |
|---|---|
| 100 lecturas concurrentes | 100/100 OK · p95 3,35 s |
| 100 mensajes simples a Salmi | 100/100 OK · p95 5,64 s; 52 DeepSeek y 48 GPT-4o-mini de respaldo |
| 40 conversaciones de agente con herramientas | 40/40 OK · p95 9,56 s |
| 70 intentos de login desde una IP | 49 OK · 21 con 429 por el límite de login |
| Ráfaga desde un solo usuario del asistente | El límite por usuario responde 429 al agotarse la cuota |

La carga de lectura y de agente no produjo errores. Las restricciones visibles son los límites por IP/usuario y la cuota del proveedor LLM, no la concurrencia del backend.

## 4. Límites actuales

| Límite | Valor | Observación |
|---|---|---|
| Login | 30 intentos / 15 min por IP | Bloquea una sesión con muchas personas detrás del mismo NAT. |
| Endpoints públicos | 30/min por IP | Aplica a postulaciones, empleos, portal y soporte. |
| Asistente público | 10/min y 40/día por IP | Un auditorio con una sola IP agota la cuota rápido. |
| Asistente interno | 20/min y 200/día por usuario | Si varias personas comparten cuenta, comparten el límite. |
| Base de datos | Pool de 5 conexiones por pod | Dos réplicas del backend: 10 conexiones en total. |
| Correo | 280 envíos/día | `MAIL_MAX_DIARIO`; la cola se detiene al alcanzarlo. |

Los contadores de rate limit viven en memoria por pod: no se comparten entre réplicas y se reinician al reiniciar el proceso.

## 5. Pendiente para producción

1. **SSO/Entra ID y gestión de usuarios**. Hoy hay correo + contraseña (scrypt) y token firmado; `x-usuario-id` solo se acepta en desarrollo/tests. El diseño de incorporación está en [INCORPORACION_SSO.md](INCORPORACION_SSO.md); se implementa cuando el producto pase a uso real.
2. **Rate limiting compartido** (Redis o gateway) y límites de login adecuados para redes corporativas.
3. **Worker único o liderazgo**: las dos réplicas del backend ejecutan suscripciones Graph, transcripciones, informes IA y reconciliación. Correo y outbox usan bloqueo, pero esos procesos no.
4. **Persistencia de Google Calendar en servidor**: hoy la conexión queda en el navegador; para varios equipos se necesitan refresh tokens cifrados y OAuth server-side.
5. **Observabilidad**: latencia, 429, cola de correo, conexiones a Supabase, costo y latencia del LLM, y alertas.
6. **Datos reales**: retención, borrado, RLS por usuario/asignación, antivirus y dominio de correo verificado.
7. **E2E** del flujo completo y **prueba de carga automatizada** en CI.
8. **Pool de base** dimensionado para la concurrencia esperada y revisión del plan de Supabase.

## 6. Pruebas

- **27 archivos y 239 pruebas** enfocadas en seguridad (2026-12-03). Antes eran 109 archivos y 679 casos.
- Backend: 15 archivos, 145 pruebas; **81,1% de líneas** en módulos críticos.
- Frontend: 9 archivos, 61 pruebas; **75,42% de líneas** en rutas, sesión y formularios.
- Asistente: 3 archivos, 33 pruebas de PII, prompt injection y contrato.
- CI: GitHub Actions ejecuta la suite, la cobertura de módulos críticos y `docs:check` en cada push y PR.
- Los tests de correo usan repositorios y proveedores falsos: no se envían correos reales.

```bash
bun --filter backend test:coverage
bun --filter frontend test:coverage
bun --filter asistente test
bun build
bun docs:check
```

## 7. Documentación vigente

- [README.md](README.md) · índice.
- [IMPLEMENTADO.md](IMPLEMENTADO.md) · evidencia.
- [arquitectura/ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) · arquitectura, roles y capacidad.
- [asistente/ARQUITECTURA.md](asistente/ARQUITECTURA.md) · agente.
- [asistente/ROLES_Y_FRASES.md](asistente/ROLES_Y_FRASES.md) · matriz de roles, frases y auditoría.
- [producto-m365/PRODUCTO_M365.md](producto-m365/PRODUCTO_M365.md) · Microsoft 365.
- [archivo/README.md](archivo/README.md) · histórico y retirados.
