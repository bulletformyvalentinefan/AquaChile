# Testing y protección de main

Actualizado: 19-10-2026. Este documento describe pruebas existentes, no resultados simulados ni una plantilla de evaluación.

## 1. Capas y alcance real

Hay dos bases de código con pruebas propias: la API Go (`backend/`) y el frontend React (`frontend/`). El frontend consume la API Go; Supabase se usa para la sesión y como base de datos detrás de la API.

| Capa | Archivos | Qué se verifica |
|---|---|---|
| Dominio Go | `backend/internal/domain/*_test.go` | Roles, matriz de permisos, matriz de transiciones del Planner, alcance por rol, validación de solicitud, evaluación y archivos |
| Contrato HTTP Go | `backend/internal/api/*_test.go` | Permisos por endpoint, 404 a recursos ajenos, conflictos de versión (409), validación (422), idempotencia, limpieza de archivos si falla la base o el storage, CSV anti-inyección, notificaciones aisladas por usuario |
| Storage Go | `backend/internal/storage/*_test.go` | Cliente de Supabase Storage contra un servidor HTTP simulado y almacén en memoria |
| Integración Go (opcional) | `backend/internal/store/postgres/*integration_test.go` | Flujo completo persistido contra una base de **pruebas**: postular → aceptar → asignar/agendar → realizar → evaluar → aprobar, con auditoría y notificaciones. Se omite sin `TEST_DATABASE_URL` |
| Reglas de negocio (frontend) | `frontend/src/test/{pub,tri,sol,seg}-*.spec.js`, `logic-boundaries.spec.js`, `flujo-reglas.spec.js`, `met-01.spec.js` | Validadores, límites de CV, TTL, filtros, matriz del Planner, CSV seguro, fechas, métricas calculadas |
| Contrato con la API Go (frontend) | `frontend/src/test/api.spec.js` | Mapeos, filtros, PATCH con versión, transición, multipart, Idempotency-Key, errores por campo, red caída y JSON inválido |
| Sesión y permisos | `frontend/src/test/seg-sesion.spec.js`, `permisos.spec.js` | Navegación directa sin sesión, permisos insuficientes, logout, sesión expirada, cuenta sin perfil, redirecciones abiertas |
| Estado y operaciones | `frontend/src/test/estado-acciones.spec.js`, `use-carga.spec.js` | El estado arranca vacío y solo cambia con respuesta confirmada; sin éxito ficticio ante fallos |
| Modo demo | `frontend/src/test/api-demo.spec.js` | El modo demo aplica las mismas reglas que la API (conflictos, permisos, informe incompleto, doble aceptación/aprobación) |
| Aceptación en UI | `frontend/src/test/dev-08-aceptacion.spec.js` | Páginas reales: postular → triar → bandeja; detecta falsos éxitos (rechazo del servidor, doble clic, sin CV, fallo al triar) |
| Componentes | `frontend/src/test/components.spec.js` | Renderizado SVG, ceros, etiquetas de campos, eventos, Toast y temporizadores |
| Herramientas | `frontend/scripts/*.test.mjs` | Guardia de tests enfocados, smoke de Supabase y provisión de cuentas demo |

Las pruebas del frontend usan un cliente simulado de la API: **no son pruebas de una base real**. Las pruebas de integración Go sí escriben en la base indicada por `TEST_DATABASE_URL`: usar siempre un proyecto de pruebas, nunca producción.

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

Los tests Jasmine ejecutan los casos en orden aleatorio y fallan si un caso no contiene expectativas. `setup.js` bloquea `fetch`: ninguna prueba unitaria debe tocar Supabase accidentalmente. El cliente se inyecta mediante `createApi`; `api.ts` conserva la conexión de la aplicación.

## 3. Cobertura: qué significa el porcentaje

La instrumentación se limita explícitamente en `frontend/babel.config.cjs` al núcleo de la aplicación:

- `src/lib/`: `logic.ts`, `api-client.ts`, `api-demo.ts`, `backend.ts`, `acciones.ts`, `estado.ts`, `permisos.ts`, `sesion.tsx`, `useCarga.ts`, `ui.ts`
- `src/components/`: `charts.tsx`, `ui.tsx`, `Toast.tsx`

`src/test/setup.js` importa estos módulos, incluso si ningún spec los importa, para que no desaparezcan del denominador. Al ampliar el alcance, actualizar tanto Babel como setup.

Umbrales globales: **85% statements, líneas y funciones; 80% ramas**. Por archivo: **80% statements, líneas y funciones; 75% ramas**. Incumplirlos hace fallar el comando; no se rebajan para esconder fallos.

Reportes: `frontend/coverage/index.html` y `frontend/coverage/lcov.info`. CI guarda el artefacto `coverage` durante 14 días, también al fallar los tests cuando hay reporte.

**No es cobertura global de la aplicación:** quedan fuera páginas, router, store, conexión/configuración Vite de Supabase y dependencias. Los fixtures tienen una prueba de reproducibilidad pero no forman parte del porcentaje instrumentado.

### Evidencia local de esta actualización

Ver `docs/EVIDENCIA_LIBERACION.md` para los comandos, el alcance y los resultados de la última corrida. Estos números no garantizan ausencia de errores; consultar el resultado de cada PR.

## 4. Supabase conectado: comprobación opcional de solo lectura

Configurar estas variables en la terminal de forma segura (no pegar claves en chats ni commitearlas):

- `SUPABASE_TEST_URL`: origen HTTPS del proyecto.
- `SUPABASE_TEST_ANON_KEY`: publishable key o JWT `anon`. Nunca `service_role` ni `sb_secret_*`.

```bash
cd frontend
pnpm test:supabase
```

El script hace únicamente GET a `familias_cargo_plantillas`, `estados_flujo`, `candidatos`, `postulaciones_publicas`, `solicitudes_evaluacion` y `eventos`, con columnas explícitas y `limit=0`. Valida también que PostgREST reconozca la relación de solicitudes con candidatos. No carga filas, no imprime cuerpos de respuesta ni claves, no aplica schema/seed/policies, ni hace insert/update/delete. Falla si faltan variables o el contrato no responde correctamente; **no usa fixtures como fallback**.

Es un chequeo del **contrato de lectura del MVP demo**, que actualmente permite lecturas anon. Una respuesta vacía con limit=0 no demuestra acceso a filas ni aislamiento RLS. Cuando se implemente autorización real, debe revisarse el acceso esperado: no abrir permisos para lograr un check verde.

En GitHub, configurar el environment **`Supabase checks`** con la variable `SUPABASE_TEST_URL` y el secret `SUPABASE_TEST_ANON_KEY`. Limitar sus deployment branches a `main` y, si se desea, exigir aprobación de un mantenedor. Ejecutar **Actions → Supabase - contratos de lectura → Run workflow**, seleccionando `main`, después de incorporar el workflow a la rama predeterminada.

El workflow rechaza otras ramas y hace checkout de `main`; nunca se ejecuta con código de un PR. No es un check obligatorio de merge y no se ejecutó contra el proyecto remoto durante esta actualización. Las pruebas de su implementación sí se ejecutan en cada PR usando HTTP simulado.

## 5. CI y PR hacia main

`.github/workflows/ci.yml` se ejecuta en cada PR hacia `main`, en cada push a `main` (incluido el merge) y manualmente:

1. **Tests (Karma + Jasmine)**: instalación con lockfile congelado → lint → tests de herramientas → política de tests → Jasmine/Karma y cobertura.
2. **Build**: solo si el job anterior pasa; vuelve a instalar con lockfile congelado, comprueba TypeScript y genera el build.

Los nombres se conservan porque son los checks exigidos por el ruleset de `main`. CI tiene permisos de lectura y no usa el environment Production, claves Supabase ni acceso a la base. Compila en modo fixtures; no es una validación del despliegue productivo. La configuración del despliegue debe mantenerse por separado.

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

- Las pruebas de aceptación en UI corren sobre el modo demo en memoria. El flujo persistido real lo cubre la prueba de integración Go, que solo se ejecuta con `TEST_DATABASE_URL` apuntando a un proyecto de pruebas: falta un job de CI con una base efímera para correrla en cada PR.
- No hay E2E de navegador contra la API desplegada (Playwright o similar); la verificación post-despliegue sigue siendo manual (ver `docs/EVIDENCIA_LIBERACION.md`).
- Las RLS se prueban con `supabase/tests/rls_negativas.sql`; la API Go entra con rol privilegiado y aplica el alcance en Go, cubierto por las pruebas del dominio y del contrato HTTP.
- Microsoft Planner, SharePoint, correo y antivirus de archivos están fuera de alcance: la interfaz no los anuncia como hechos.
- Probar constraints, triggers y aislamiento entre usuarios requiere un proyecto Supabase de pruebas separado y usuarios controlados. No ejecutar escrituras de test contra la base conectada actual.
