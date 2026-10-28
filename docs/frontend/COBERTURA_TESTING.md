# Testing y protección de main

Actualizado: 19-10-2026. Este documento describe pruebas existentes, no resultados simulados ni una plantilla de evaluación.

## 1. Capas y alcance real

Existe una API Go en `backend/`. El frontend consume sus contratos HTTP y usa
Supabase Auth para la sesión. Los fixtures requieren `VITE_DATA_MODE=fixtures`
explícito; no reemplazan respuestas fallidas ni listas vacías en modo real.

| Capa | Archivos | Qué se verifica |
|---|---|---|
| Reglas de negocio | `frontend/src/test/{pub,tri,sol,seg}-*.spec.js`, `logic-boundaries.spec.js` | Validadores, límites de CV, reloj, TTL, filtros combinados, permisos y transiciones puras |
| Datos / contrato HTTP simulado | `frontend/src/test/api.spec.js` | API Go, UUID, perfil, métricas, respuestas vacías, errores y demo explícita |
| Sesión, rutas y store | `frontend/src/test/auth-{store,app}.spec.js` | Login/logout simulado, permisos, rutas directas, ausencia de consultas internas en página pública y descarte de respuestas de otra sesión |
| Límites de escritura y CSV | `frontend/src/test/{write-boundaries-ui,csv}.spec.js` | Bloqueos en modo real, demo identificada, CV obligatorio en demo, homónimos por UUID y escape de CSV |
| Métricas de páginas | `frontend/src/test/metricas-ui.spec.js` | Carga, error, reintento, ceros, timing nulo y restricción de consultas globales por rol |
| Componentes | `frontend/src/test/met-01.spec.js`, `components.spec.js` | Renderizado SVG, totales, ceros, etiquetas de campos, cambios de inputs/selects, botón deshabilitado, Toast y temporizadores |
| Herramientas de pruebas | `frontend/scripts/*.test.mjs` | Guardia de tests enfocados/pendientes y seguridad/comportamiento del smoke de Supabase |
| Navegador con API/Auth locales sintéticos | `frontend/e2e/integration.spec.ts` | Login, recarga de sesión, logout, permisos, errores/reintento, doble submit y ausencia de falso éxito; escritorio y móvil |
| Aceptación HTTP Go | `backend/internal/api/aceptacion_test.go` | Router real con identidad y repositorios sintéticos: 401/403, archivo inválido, envío idempotente y listado sin hashes ni correo/IP |
| Supabase remoto (opcional) | `frontend/scripts/supabase-smoke.mjs` | Contrato de esquema migrado y rechazo de acceso anónimo; revisar sus variables antes de ejecutar |

Las pruebas de contrato con cliente simulado **no son pruebas de una base real**. El smoke remoto tampoco certifica migraciones, restricciones SQL, triggers, RLS por usuario ni escrituras.

## 2. Ejecutar localmente, sin Docker

Requisitos: Node **22.18+** (o 24.11+), pnpm 10 y Chrome/Chromium instalado. CI usa la última versión 22 disponible. No se necesitan credenciales para el control obligatorio.

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm check
```

`pnpm check` ejecuta, en orden: lint → tests de herramientas → política de tests + Karma/Jasmine con cobertura → TypeScript y build Vite.

Si Karma no encuentra el navegador, indicar su ruta real:

```bash
CHROME_BIN=/ruta/al/chrome pnpm test
```

| Comando | Uso |
|---|---|
| `pnpm lint` | Análisis estático; los errores bloquean, las advertencias se muestran |
| `pnpm test:policy` | Rechaza `fit`, `fdescribe`, `xit`, `xdescribe`, `pending`, `.only`, `.skip` y casos sin implementación |
| `pnpm test:tooling` | Tests Node de las herramientas, con HTTP simulado |
| `pnpm test` / `pnpm test:coverage` | Una ejecución ChromeHeadless con cobertura obligatoria |
| `pnpm test:watch` | Reejecución al editar; salir con Ctrl+C |
| `pnpm build` | Comprobación TypeScript y build de producción |
| `pnpm test:e2e` | Playwright con app real y API/Auth simulados por HTTP local; sin servicios externos |

Los tests Jasmine ejecutan los casos en orden aleatorio y fallan si un caso no contiene expectativas. `setup.js` bloquea `fetch`: ninguna prueba unitaria debe tocar Supabase accidentalmente. El cliente se inyecta mediante `createApi`; `api.ts` conserva la conexión de la aplicación.

## 3. Cobertura: qué significa el porcentaje

La instrumentación se limita explícitamente en `frontend/babel.config.cjs` a:

- `src/lib/logic.ts`
- `src/lib/api-client.ts`
- `src/lib/ui.ts`
- `src/components/charts.tsx`
- `src/components/ui.tsx`
- `src/components/Toast.tsx`

`src/test/setup.js` importa los seis módulos, incluso si ningún spec los importa, para que no desaparezcan del denominador. Al ampliar el alcance, actualizar tanto Babel como setup.

Umbrales globales: **85% statements, líneas y funciones; 80% ramas**. Por archivo: **80% statements, líneas y funciones; 75% ramas**. Incumplirlos hace fallar el comando; no se rebajan para esconder fallos.

Reportes: `frontend/coverage/index.html` y `frontend/coverage/lcov.info`. CI guarda el artefacto `coverage` durante 14 días, también al fallar los tests cuando hay reporte.

**No es cobertura global de la aplicación:** quedan fuera páginas, router, store, conexión/configuración Vite de Supabase y dependencias. Los fixtures tienen una prueba de reproducibilidad pero no forman parte del porcentaje instrumentado.

### Evidencia local de esta actualización

Los resultados de esta rama se registran en [DEV_NICOLAS.md](./DEV_NICOLAS.md).
Las pruebas UI nuevas no amplían por sí solas el alcance de instrumentación.
No confundir un porcentaje alto de estos seis módulos con cobertura de toda la aplicación.

## 4. Supabase conectado: comprobación opcional de solo lectura

El smoke remoto no es necesario para las pruebas locales. Revisar las variables
que exige `frontend/scripts/supabase-smoke.mjs`: el workflow actual y el script
no están alineados. No añadir credenciales privilegiadas a un PR ni al frontend
para conseguir un check verde. Ejecutarlo solo contra un proyecto de pruebas
autorizado, desde un entorno protegido.

```bash
cd frontend
pnpm test:supabase
```

No se ejecutó el smoke remoto en esta entrega. Las pruebas de herramientas usan
transporte simulado. No demuestran el estado desplegado, aislamiento entre
usuarios ni persistencia completa. Nunca abrir permisos anónimos para satisfacer
una prueba antigua.

## 5. CI y PR hacia main

`.github/workflows/ci.yml` se ejecuta en cada PR hacia `main`, en cada push a
`main` o `feat/nicolas-issues-mvp`, y manualmente:

1. **Tests (Karma + Jasmine)**: instalación con lockfile congelado → lint → tests de herramientas → política de tests → Jasmine/Karma y cobertura.
2. **Build**: solo si el job anterior pasa; vuelve a instalar con lockfile congelado, comprueba TypeScript y genera el build.
3. **Backend (Go)**: análisis estático y pruebas sin integración Postgres ni variables de conexión.
4. **Browser (synthetic API)**: Playwright en escritorio y móvil, con Vite y servidor HTTP sintético locales; sin credenciales.

Los nombres `Tests (Karma + Jasmine)` y `Build` se conservan porque son los checks
exigidos por el ruleset de `main`. CI tiene permisos de lectura y no usa el
environment Production, claves Supabase ni acceso a la base. Build compila en
fixtures; navegador usa API local sintética. No validan el despliegue productivo.

Proceso del equipo:

1. Crear una rama desde `main`; añadir la corrección y una prueba de regresión.
2. Ejecutar `pnpm check` antes de subirla.
3. Abrir PR hacia `main` y revisar el resultado de ambos checks.
4. Si cambia `main`, actualizar la rama y esperar las nuevas verificaciones.
5. Resolver conversaciones y obtener aprobación de otro colaborador. Un nuevo push invalida aprobaciones anteriores.
6. Hacer merge; CI vuelve a ejecutarse sobre el commit incorporado a `main`.

Un fallo post-merge no revierte el merge automáticamente. Abrir un PR de corrección o de reversión; no saltarse las reglas con un push directo.

## 6. Cómo escribir nuevas pruebas

- Seguir Arrange → Act → Assert; verificar resultados concretos, no solo que no haya excepción.
- Cubrir caso válido, inválido y límites. Congelar entradas para detectar mutaciones cuando aplique.
- Usar datos ficticios y controlar el reloj. Desmontar roots React, eliminar nodos y restaurar temporizadores al terminar.
- Para componentes, envolver render y eventos en `act` y comprobar DOM/comportamiento observable.
- Para datos, inyectar un cliente simulado y comprobar también la consulta/payload; probar errores y arrays vacíos por separado.
- No añadir `.only`, `.skip`, `fit`, `pending` ni pruebas sin expectativas.
- Añadir el test que falla por la regresión antes de corregirla. No modificar simplemente el resultado esperado para que pase.

## 7. Riesgos y trabajo pendiente

- Hay pruebas UI y backend Go, pero no una aceptación E2E contra servicios reales. Los mocks de sesión y del servidor no certifican persistencia.
- El modo API no vuelve a fixtures por errores. Las escrituras internas siguen pendientes de contrato y están bloqueadas; **un frontend que muestra datos no demuestra persistencia**.
- El control de intentos y TTL es lógica de frontend demo: no constituye rate-limit por IP ni purga programada en el servidor. El indicador `bloqueo24h` actual no implementa por sí solo un bloqueo persistente de 24 horas.
- Las políticas SQL locales son demo y permiten lecturas amplias; estas pruebas no certifican seguridad productiva ni reflejan necesariamente el estado desplegado.
- Probar constraints, triggers, inserciones y aislamiento entre usuarios requiere un proyecto Supabase de pruebas separado y usuarios controlados. No ejecutar schema, seed o escrituras de test contra la base conectada actual.
- El harness Go de integración exige `TEST_DATABASE_URL` explícito, sin fallback a `DATABASE_URL`. Para una comprobación local sin BD, excluir `TestIntegracion` y no cargar variables de una base real.
