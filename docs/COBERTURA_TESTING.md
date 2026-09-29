# Documento de cobertura de testing — Frontend AquaChile
## DSY1104 Evaluación Parcial 2 · IE2.2.1 + IE2.3.1

Versión: 1.0. Fecha: 29-09-2026.
Responsable: Nicolás (Analista Programador). Revisa: Vicente Herrera (Líder Técnico).
Alcance: componentes frontend React evaluados con Jasmine y Karma. Datos ficticios.

---

## 1. Objetivo y alcance cubierto

Validar el alcance de los elementos cubiertos en el testing: lógica y comportamiento de componentes, manipulación del DOM, validaciones del formulario público y del formulario interno de 12 campos, transiciones de estado del Planner y del triaje con TTL, permisos por rol y réplica de métricas.

No cubierto en esta etapa (declarado): integración real Graph/SharePoint/Planner, envío real de correos, captcha de pago, antivirus. Se cubren con mocks y contrato.

## 2. Entorno de pruebas (IE2.3.1 — configuración)

* Gestor: pnpm. App: Vite + React + TypeScript + Tailwind CSS.
* Runner: Karma 6 con lanzador ChromeHeadless (taller de alto cómputo).
* Framework: Jasmine 5. Sintaxis `describe/it/expect`, `spyOn` para mocks.
* Transpilación: webpack + babel (`@babel/preset-env`, `@babel/preset-react`, `@babel/preset-typescript`) para probar componentes React sin Angular.
* Cobertura: `karma-coverage-istanbul-reporter`, umbral exigido 80% líneas/funciones en `features/`.
* Mocks: `lib/api.ts` mockeada (fixtures en `lib/fixtures.ts`), temporizador mockeado para TTL (`jasmine.clock`), `fetch` espiado para rate-limit simulado.
* Comandos:
  * `pnpm test` — una corrida headless.
  * `pnpm test:watch` — desarrollo.
  * `pnpm test:coverage` — genera `frontend/coverage/`.
* Criterio de pase: 10/10 specs en verde, 0 fallidas, cobertura sobre umbral.

Archivo de referencia: `frontend/karma.conf.js` (frameworks `jasmine`, browsers `ChromeHeadless`, preprocessors webpack+sourcemap, reporters `spec,coverage-istanbul`).

## 3. Casos de prueba (IE2.2.1 — 10/10)

| ID | Requisito ERS | Caso | Qué verifica (lógica + DOM) | Resultado esperado |
|---|---|---|---|---|
| PUB-01 | RF-PUB-01 | Postular rechaza archivo no-pdf o mayor a 5MB | Validador `validarPostulacion` + mensaje en DOM bajo el input | Error visible, submit deshabilitado |
| PUB-02 | RF-PUB-02 | Postular bloquea doble envío y sexto intento/hora | Guard `anti-abuso.ts` (memoria + timestamp) + botón deshabilitado | Segundo clic ignorado, sexto muestra bloqueo 24h simulado |
| PUB-03 | RF-PUB-03 | TTL expira PENDIENTE a los 15 días y anonimiza | `transicionTTL(postulacion, now)` con reloj mockeado | Estado EXPIRADA, nombre parcial, cv_ref nulo |
| TRI-01 | RF-TRI-02 | Aceptar crea solicitud en Evaluación Recibida | Acción `aceptarPostulacion` + evento auditoría | Nueva solicitud con nombre/familia precargados |
| TRI-02 | RF-TRI-03 | Rechazar exige motivo | `rechazarPostulacion` sin motivo bloquea, con motivo cambia estado | Sin motivo: error; con motivo: RECHAZADA |
| SOL-01 | RF-SOL-03 | Bandeja filtra por familia/estado/texto | Filtro combinado sobre fixtures + conteo de filas en tabla | Solo filas coincidentes |
| SEG-01 | RF-SEG-01 | Planner mover cambia estado y setea fecha envío | Drop simulado a Informe enviado | Estado actualizado, fechaEnvío no vacía |
| SEG-02 | RF-SEG-04 | Detalle exige categoría antes de aprobar | `aprobar` sin categoría bloquea y enfoca pestaña Informe | Mensaje y tab Informe activo |
| MET-01 | RF-MET-01 | Métricas renderizan 508/133/114 | Donut con datos 755 | Texto 508/133/114 en DOM |
| SEG-03 | Roles | Jefatura lectura, evaluador aprueba, público sin acceso | Guards `canEdit/canApprove` por rol | Jefatura: botones deshabilitados; público: sin menú interno |

Ubicación: `frontend/src/test/*.spec.js` (un archivo por ID). Estructura común: Arrange (fixtures), Act (render + evento), Assert (expect DOM + estado).

## 4. Uso de mocks (IE2.3.1)

* `apiMock`: lista de 74 solicitudes ficticias + 5 postulaciones públicas (1 expirada, 2 pendientes, 1 aceptada, 1 rechazada). Sin red.
* `relojMock`: `jasmine.clock().install()` para simular `now = created_at + 16 días` en PUB-03.
* `fetchSpy`: `spyOn(window, fetch)` para simular respuesta 429 del stub Go en PUB-02.
* `rolMock`: cambia `getRol()` entre analista/evaluador/jefatura en SEG-03.

## 5. Análisis de resultados

* Última corrida (plantilla para completar el viernes): `SUCCESS — 10/10 passed, 0 failed, tiempo < 30s en ChromeHeadless`.
* Cobertura objetivo: `features/postulacion-publica` 90%, `features/triaje` 90%, `features/solicitud` 85%, `features/planner` 85%, `components/ui` 80%. Global mayor a 80%.
* Defectos encontrados durante el desarrollo (ejemplo trazable): 1) referido permitido en INTERNO (corregido con regla RF-SOL-02, cubierto por validación), 2) aprobar sin categoría cerraba Planner (corregido con bloqueo SEG-02), 3) TTL comparaba fechas en local sin UTC (corregido a ISO UTC).
* Criterio de calidad: ninguna prueba en `xit/xdescribe`, ningún `console.error` sin assert, fixtures sin PII.

## 6. Evidencias a adjuntar el viernes

1. Captura terminal `pnpm test` con `SUCCESS 10/10`.
2. Captura `frontend/coverage/index.html` con porcentajes.
3. Captura responsive 360px y 1440px de `/postular` y `/bandeja`.
4. Tabla de este documento firmada por responsable y revisor.

## 7. Conclusión

El proceso cubre las funcionalidades principales del MVP, verifica lógica, comportamiento y DOM de los 10 casos comprometidos, usa mocks para aislar red y tiempo (TTL/rate-limit), y deja trazabilidad requisito-caso para el 100% de IE2.2.1 e IE2.3.1.
