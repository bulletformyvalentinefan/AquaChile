# Testing y protección de main

Actualizado: 16-10-2026. Este documento describe pruebas existentes, no resultados simulados ni una plantilla de evaluación.

## 1. Capas y alcance real

No existe un servidor Go ni otro backend independiente implementado. El frontend usa Supabase y fixtures demo.

| Capa | Archivos | Qué se verifica |
|---|---|---|
| Reglas de negocio | `frontend/src/test/{pub,tri,sol,seg}-*.spec.js`, `logic-boundaries.spec.js` | Validadores, límites de CV, reloj, TTL, filtros combinados, permisos y transiciones puras |
| Datos / contrato Supabase simulado | `frontend/src/test/api.spec.js` | Tablas, select, relación candidato, límites, orden, mapeos, payload de insert, respuestas vacías, errores y modo offline |
| Componentes | `frontend/src/test/met-01.spec.js`, `components.spec.js` | Renderizado SVG, totales, ceros, etiquetas de campos, cambios de inputs/selects, botón deshabilitado, Toast y temporizadores |
| Herramientas de pruebas | `frontend/scripts/*.test.mjs` | Guardia de tests enfocados/pendientes y seguridad/comportamiento del smoke de Supabase |
| Supabase remoto (opcional) | `frontend/scripts/supabase-smoke.mjs` | Acceso al contrato de lectura de seis tablas y relación candidato mediante GET con `limit=0` |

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

`pnpm check`: **82/82 tests Jasmine y 28/28 tests Node**, build correcto. Los seis módulos instrumentados alcanzaron 100% de líneas, statements, ramas y funciones. Lint reportó dos advertencias preexistentes de Fast Refresh por exportaciones mixtas. Estos números no garantizan ausencia de errores; consultar el resultado de cada PR.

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

- No hay pruebas end-to-end de páginas completas, autenticación, persistencia de cambios del store ni un backend Go.
- `api-client.ts` conserva el fallback demo a fixtures si PostgREST devuelve un error. Los tests documentan este comportamiento; **un frontend que muestra datos no demuestra que Supabase esté conectado**.
- El control de intentos y TTL es lógica de frontend demo: no constituye rate-limit por IP ni purga programada en el servidor. El indicador `bloqueo24h` actual no implementa por sí solo un bloqueo persistente de 24 horas.
- Las políticas SQL locales son demo y permiten lecturas amplias; estas pruebas no certifican seguridad productiva ni reflejan necesariamente el estado desplegado.
- Probar constraints, triggers, inserciones y aislamiento entre usuarios requiere un proyecto Supabase de pruebas separado y usuarios controlados. No ejecutar schema, seed o escrituras de test contra la base conectada actual.
