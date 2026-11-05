<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="170">
</p>

<h1 align="center">Guía de estudio y defensa · Vicente Herrera</h1>

<p align="center">
  <b>Líder Técnico · Arquitecto de Software y Cloud</b><br>
  DSY1104 Desarrollo Fullstack II · Evaluación Parcial 2 · 10 minutos
</p>

<p align="center">
  <a href="../informes/INFORME_VICENTE.md">Informe formal de participación</a>
</p>

---

## 1. Resumen del producto

> "Presentamos AquaChile, una plataforma desplegada y operativa para gestionar reclutamiento y evaluación psicolaboral. No es una maqueta: las postulaciones, candidatos, solicitudes, evaluaciones y documentos persisten en PostgreSQL/Supabase. El producto está en `https://aquachile.plop.blog` y usa datos de prueba controlados para no exponer información personal real."

**Flujo:** el postulante envía sus antecedentes, el analista hace el triaje, se crea el candidato y la solicitud, el evaluador registra la evaluación y el sistema cierra la solicitud y mueve el Planner a `Informe enviado`.

## 2. Mi rol

**Líder Técnico · Arquitecto de Software y Cloud.** Definí la arquitectura, el stack, la estructura del repositorio y los contratos entre frontend, API, base de datos y nube. Construí el portal público, el módulo de postulaciones, la integración del asistente Salmi y el despliegue en k3s.

| Área | Mi aporte | Evidencia |
|---|---|---|
| Arquitectura y stack | React + Vite + TypeScript + Tailwind, Express, PostgreSQL/Supabase, k3s | `docs/arquitectura/ARQUITECTURA.md` |
| Estructura | Monorepo `frontend`, `backend`, `asistente`, `supabase`, `k8s` | `README.md` |
| Portal y postulaciones | Landing, formulario, consentimiento y API | `022938c`, `6261408` |
| Base de datos | Esquema versionado, seed y migraciones iniciales | `87e0925` |
| Asistente Salmi | Pod interno, guardrails, fallback y contexto | `fe1dc23` |
| Diseño | Portal editorial y panel responsive | `8eb76b7`, `022938c` |
| Despliegue | k3s, GHCR, Cloudflare Tunnel, Traefik y Flux | `5bc260f`, `d3416db` |

**Lo que no debo decir:** "hice todo el backend". El backend actual está repartido con Nicolás y Jeremy. Frase correcta: *"Definí la arquitectura y construí la base del portal, postulaciones, el asistente y el despliegue."*

## 3. Cómo cubro la rúbrica

| Indicador | Peso | Dónde lo cubro |
|---|---|---|
| IE2.1.3 · Diseño con framework JS | 15% | Stack, arquitectura, estructura y recorrido del portal |
| IE2.1.4 · Componentes, props, estados y responsive | 20% | `App`, `Layout`, `PostularPage`, recorrido en 360 px y escritorio |
| IE2.2.2 · Pruebas unitarias | 15% | Test en vivo de `CandidatosPage` |
| IE2.3.2 · Proceso de testeo | 10% | Vitest, mocks, `userEvent`, cobertura y CI |

La entrega grupal (40%) se respalda con el [README](../../README.md), el [ERS](../frontend/ERS.md) y la [cobertura](../frontend/COBERTURA_TESTING.md).

## 4. Guion de 10 minutos

| Minuto | Qué digo o muestro |
|---|---|
| 0:00–0:30 | Saludo, rol y objetivo: producto real y su arquitectura. |
| 0:30–1:30 | Problema, solución, roles y flujo. |
| 1:30–3:30 | **Código**: `App.tsx`, `RutaPrivada`, `Layout` y `PostularPage`. |
| 3:30–6:30 | **Tests**: describir la suite, crear un test y ejecutarlo. |
| 6:30–8:00 | Recorrido: `/`, `/postular`, `/login`, `/panel` y responsive. |
| 8:00–9:00 | Salmi, k3s, GHCR y Flux. |
| 9:00–10:00 | Decisiones, pendientes y cierre. |

## 5. Código importante

### Rutas y protección

`frontend/src/App.tsx:50`

```tsx
<Routes>
  <Route path="/" element={<LandingPage />} />
  <Route path="/postular" element={<PostularPage />} />
  <Route path="/login" element={<LoginPage />} />
  <Route element={<Interno />}>
    <Route path="/panel" element={<InicioPage />} />
    <Route path="/candidatos" element={<CandidatosPage />} />
    <Route path="/candidatos/nuevo" element={<CandidatoFormPage />} />
    <Route path="/candidatos/:id" element={<CandidatoFormPage />} />
    <Route path="/solicitudes" element={<SolicitudesPage />} />
    <Route path="/solicitudes/nueva" element={<SolicitudNuevaPage />} />
    <Route path="/solicitudes/:id" element={<SolicitudDetallePage />} />
    <Route path="/postulaciones" element={<PostulacionesPage />} />
    <Route path="/planner" element={<PlannerPage />} />
    <Route path="/archivos" element={<ArchivosPage />} />
    <Route path="/archivos/:solicitudId" element={<ArchivosPage />} />
    <Route path="/asistente" element={<AsistentePage />} />
  </Route>
  <Route path="*" element={<PaginaNoEncontrada />} />
</Routes>
```

**Qué explicar:** `Routes` declara la navegación; `Interno` envuelve las rutas privadas con `RutaPrivada` y `Layout`; `*` cubre el 404.

`frontend/src/components/RutaPrivada.tsx:6`

```tsx
const { usuario } = useSesion();
const location = useLocation();
if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
return <>{children}</>;
```

**Qué explicar:** sin sesión no se renderiza la pantalla; `Navigate` redirige y conserva la ruta de origen.

### Permisos y estado

`frontend/src/context/SesionContext.tsx:46`

```tsx
case 'crearSolicitud':
case 'editarSolicitud':
case 'crearCandidato':
case 'editarCandidato':
case 'revisarPostulaciones':
  return rol === 'admin' || rol === 'analista';
case 'cambiarEstado':
case 'editarEvaluacion':
  return rol === 'admin' || rol === 'evaluador';
```

**Qué explicar:** la UI oculta acciones según el rol, pero el backend vuelve a validar con `exigirRol`. Nunca se confía solo en el navegador.

`frontend/src/pages/PostularPage.tsx:27`

```tsx
const [form, setForm] = useState<NuevaPostulacion>({
  ...VACIO,
  cargo: cargoInicial,
  familia: vacanteInicial?.familia ?? '',
});
const [intentado, setIntentado] = useState(false);
const [enviando, setEnviando] = useState(false);
// ...
const errores = { ...erroresServidor, ...(intentado ? validarPostulacion(form) : {}) };
```

**Qué explicar:** `useState` controla formulario, intento y envío; los errores se calculan solo después del primer envío para no mostrar todo en rojo al entrar.

`frontend/src/lib/useCarga.ts:5`

**Qué explicar:** centraliza carga, error y recarga; usa una secuencia para descartar respuestas viejas. Es el patrón que usan todas las pantallas.

## 6. Cómo se crea un test en Vite/Vitest

> "Vite es el servidor de desarrollo y build; **Vitest** es el runner de pruebas y reutiliza la configuración de Vite (`vite.config.ts`, bloque `test`)."

### Plantilla base

```tsx
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderEn } from '../test/utils';
import { Pantalla } from './Pantalla';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/recurso', () => ({ apiRecurso: api }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listar.mockResolvedValue([]);
});

describe('Pantalla', () => {
  it('describe el comportamiento esperado', async () => {
    renderEn(<Pantalla />, { ruta: '/ruta' });

    expect(await screen.findByText('Texto esperado')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Acción' }));

    await waitFor(() => expect(api.listar).toHaveBeenCalled());
  });
});
```

### Pasos

1. Elegir pantalla y API.
2. Crear `Nombre.test.tsx` o agregar un `it` a un archivo existente.
3. Mockear la API con `vi.hoisted` + `vi.mock`.
4. Renderizar con `renderEn` (aporta router y sesión).
5. Buscar con `getByRole`, `getByLabelText` o `findByText`.
6. Interactuar con `userEvent`.
7. Esperar con `findBy` o `waitFor`.
8. Afirmar con `expect`.
9. Ejecutar solo el archivo.

```bash
pnpm --filter frontend exec vitest run src/pages/CandidatosPage.test.tsx
```

### Errores comunes

- No usar `await` con `userEvent` o `findBy`.
- Mockear una ruta distinta a la que importa la pantalla.
- Buscar por clase CSS en vez de rol o etiqueta.
- Olvidar `renderEn` y quedarse sin router o sesión.
- Usar `getBy` cuando el contenido aparece después de una petición; corresponde `findBy`.

## 7. Nuestros tests

**Total: 43 archivos y 176 pruebas.** Frontend: 21 archivos / 75 pruebas. Backend: 16 / 72. Asistente: 6 / 29. Conteo verificado con `vitest run --reporter=json`.

### Frontend · 21 archivos / 75 pruebas

| Archivo | # | Qué prueba |
|---|---|---|
| `src/App.test.tsx` | 5 | Rutas públicas y privadas, redirección sin sesión y 404. |
| `src/pages/LandingPage.test.tsx` | 4 | Mensaje principal, secciones, vacantes y acceso interno. |
| `src/pages/PostularPage.test.tsx` | 4 | Validación, envío con código de referencia, preselección y error. |
| `src/pages/LoginPage.test.tsx` | 3 | Inicio de sesión, error de acceso y redirección. |
| `src/pages/PostulacionesPage.test.tsx` | 4 | CV y mensaje, paginación de 50, estado vacío y permisos. |
| `src/pages/CandidatosPage.test.tsx` | 4 | Paginación, búsqueda, vacío, reintento y acciones ocultas. |
| `src/pages/CandidatoFormPage.test.tsx` | 4 | Validación vacío, edición, error del backend y permisos. |
| `src/pages/SolicitudesPage.test.tsx` | 3 | Listado, filtro por estado, vacío y reintento. |
| `src/pages/SolicitudNuevaPage.test.tsx` | 4 | Búsqueda en servidor, validación, creación y errores. |
| `src/pages/SolicitudDetallePage.test.tsx` | 5 | Estado, responsable, observaciones, cierre y permisos. |
| `src/pages/InicioPage.test.tsx` | 5 | Indicadores, carga, ceros, reintento y métricas ausentes. |
| `src/pages/PlannerPage.test.tsx` | 2 | Arrastre con fecha, persistencia y transición inválida. |
| `src/pages/ArchivosPage.test.tsx` | 3 | Carpeta directa por URL, carga por id y subida. |
| `src/pages/AsistentePage.test.tsx` | 2 | Retoma el hilo reciente y muestra la respuesta guardada. |
| `src/components/BusquedaInput.test.tsx` | 2 | Debounce de 300 ms y cancelación al desmontar. |
| `src/components/EvaluacionSeccion.test.tsx` | 4 | Permisos, registro, lectura y actualización. |
| `src/components/asistente/AsistenteWidget.test.tsx` | 5 | Panel público, respuesta, fallback, contexto y sugerencias. |
| `src/components/asistente/AsistenteHistorial.test.tsx` | 2 | Continuidad de chat público e interno con 14 mensajes. |
| `src/lib/validaciones.test.ts` | 2 | Fecha de Chile y formato de celular. |
| `src/lib/expedientes.test.ts` | 4 | Fecha en español, datos de Supabase y campos vacíos. |
| `src/lib/useCarga.test.tsx` | 4 | Respuestas fuera de orden, desmonte y recarga. |

### Backend · 16 archivos / 72 pruebas

| Archivo | # | Qué prueba |
|---|---|---|
| `src/app.test.ts` | 5 | Liveness, readiness con y sin base, 404 JSON e inválido. |
| `src/config.test.ts` | 5 | Arranque en producción y confianza por proxy. |
| `src/paginacion.test.ts` | 4 | Límites, offset y SQL parametrizado. |
| `src/middleware/limitadores.test.ts` | 6 | Rate limit, rotación de cabeceras, proxies y IPv6. |
| `src/modules/candidatos/candidatos.test.ts` | 2 | Duplicado 409 y 404 al editar inexistente. |
| `src/modules/candidatos/candidatos.repository.test.ts` | 1 | Búsqueda por correo indexado sin `lower()`. |
| `src/modules/usuarios/usuarios.repository.test.ts` | 1 | Ídem en usuarios. |
| `src/modules/solicitudes/solicitudes.test.ts` | 9 | Matriz de transiciones, responsable y edición. |
| `src/modules/solicitudes/solicitudes.planner.test.ts` | 5 | Etapas, fecha de entrevista, informe y retroceso. |
| `src/modules/evaluaciones/evaluaciones.test.ts` | 6 | Registro, finalización, trigger y roles. |
| `src/modules/postulaciones/postulaciones.test.ts` | 5 | Publicación, consentimiento, honeypot y roles. |
| `src/modules/documentos/documentos.test.ts` | 8 | Carga, reemplazo, formatos, límites y permisos. |
| `src/modules/documentos/documentos.extraer.test.ts` | 2 | Extracción de Excel e ilegible. |
| `src/modules/dashboard/dashboard.test.ts` | 4 | Cuentas, ceros y sesión. |
| `src/modules/asistente/asistente.test.ts` | 7 | Contexto, mascarado, hilos y permisos. |
| `src/modules/asistente/asistente.cliente.test.ts` | 2 | Sugerencias sin LLM y enmascaramiento. |

### Asistente · 6 archivos / 29 pruebas

| Archivo | # | Qué prueba |
|---|---|---|
| `src/app.test.ts` | 5 | FAQ, PII enmascarada, sanitiza perfil, bloquea contratación y token. |
| `src/config.test.ts` | 2 | Token interno obligatorio en producción. |
| `src/guardrails.test.ts` | 5 | Mascarado, bloqueos de decisión y respuestas vacías. |
| `src/llm.test.ts` | 5 | Failover 429, claves fuera del texto y modelos agrupados. |
| `src/politicaPerfil.test.ts` | 5 | Elimina PII e inyecciones conservando métricas. |
| `src/prompt.test.ts` | 7 | Identidad, PII, respuestas profesionales y cierre único. |

**Técnicas:** `vi.mock` aísla la API; `renderEn` aporta router y sesión; `userEvent` simula al usuario; `waitFor` espera el debounce; `coverage` mide el alcance.

## 8. Test en vivo asignado

`frontend/src/pages/CandidatosPage.test.tsx:41`:

```tsx
it('oculta crear y editar a jefatura', async () => {
  renderEn(<CandidatosPage />, { ruta: '/candidatos', rol: 'jefatura' });
  expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Registrar candidato' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
});
```

**Qué explicar:** `describe`/`it`; el mock de `apiCandidatos` con `vi.hoisted` + `vi.mock`; `renderEn` aporta router y sesión con `rol: 'jefatura'`; `findByText` espera la carga y `queryByRole(...).not.toBeInTheDocument()` comprueba que la UI oculta las acciones que el backend también deniega.

## 9. Si me piden un test de otra pantalla

| Pantalla | Mock |
|---|---|
| Candidatos | `../api/candidatos` → `listar` |
| Inicio | `../api/dashboard` → `obtener` + `../api/solicitudes` → `listar` |
| Solicitudes | `../api/solicitudes` → `listar` + `../api/usuarios` → `listar` |
| Postulaciones | `../api/postulaciones` → `listar`, `aceptar`, `rechazar` |
| Formulario candidato | `../api/candidatos` → `obtener`, `crear`, `actualizar` |
| Planner | `../api/solicitudes` → `listar`, `moverPlanner` |

## 10. Flujo que debo validar

1. `/` → portada.
2. `/postular` → formulario y validación.
3. `/login` → analista.
4. `/postulaciones` → aceptar.
5. `/candidatos` → verificar candidato.
6. `/solicitudes` → abrir y cambiar a `En proceso`.
7. `/solicitudes/:id` → evaluación `Completada`.
8. `/panel` → indicador actualizado.
9. `/planner` → `Informe enviado`.

### Cuentas de prueba

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

## 11. Lo que todos debemos saber

### Estructura del frontend

```text
frontend/src/
├── main.tsx        BrowserRouter + SesionProvider
├── App.tsx         Rutas
├── pages/          Una pantalla por ruta
├── components/     UI reutilizable y dominio
├── context/        Sesión y permisos
├── api/            Un módulo por recurso
├── lib/            Tipos, catálogos, validaciones y useCarga
└── test/           Setup y helpers
```

### Conceptos React

| Concepto | Archivo | Frase |
|---|---|---|
| Props | `components/EvaluacionSeccion.tsx:23` | Recibe `solicitud` y `onCambio`. |
| `useState` | `pages/CandidatoFormPage.tsx:23` | Estado del formulario, errores y envío. |
| `map()` | `pages/CandidatosPage.tsx:75` | Genera filas con `key`. |
| Eventos | `CandidatoFormPage.tsx:75` | `onSubmit`, `onChange`, `onClick`. |
| Condicionales | `CandidatosPage.tsx:58` | Cargando, vacío, error o tabla. |
| Validaciones | `lib/validaciones.ts:11` | Reglas puras; el backend revalida. |
| Navegación | `App.tsx:50` | `Routes`, `Link`, `useNavigate`, `useParams`. |
| Responsive | `Layout.tsx:36` y `:96` | Sidebar en escritorio; barra en móvil. |

### Roles

| Rol | Alcance |
|---|---|
| Postulante | Solo `/postular`. |
| Analista | Triaje, candidatos y solicitudes. |
| Evaluador | Evaluaciones y estados. |
| Jefatura | Consulta e indicadores. |
| Administrador | Operación completa. |

## 12. Preguntas probables

1. **¿Dónde está el estado de un formulario?** En `useState` dentro de la página; por ejemplo `CandidatoFormPage.tsx:23`.
2. **¿Qué pasa si la API falla?** `useCarga` guarda el error y la pantalla ofrece reintento.
3. **¿Qué es `vi.mock`?** Reemplaza un módulo real por uno controlado para aislar la prueba.
4. **¿Qué es `renderEn`?** Envuelve la pantalla en `MemoryRouter` y `SesionProvider`.
5. **¿Diferencia entre `getBy` y `findBy`?** `getBy` es inmediato; `findBy` espera y falla si no aparece.
6. **¿Qué es `waitFor`?** Reintenta una aserción hasta que se cumple o vence el tiempo.
7. **¿Dónde se validan los roles?** En la UI con `puede()` y en el backend con `exigirRol`.
8. **¿Por qué k3s?** Manifiestos versionados, imágenes GHCR, Cloudflare Tunnel y actualización con Flux.
9. **¿Qué falta?** Auth real, RLS por usuario, Storage/retención, auditoría y E2E.

## 13. Errores que debo evitar

- Decir "demo" o "maqueta": es un producto desplegado.
- Decir "hice todo el backend".
- Mostrar pantallas sin abrir código.
- Explicar Vitest como si fuera Vite.
- Prometer M365, notificaciones o Storage ya implementados.
- Usar el número de commits como argumento.

## 14. Checklist

- [ ] `pnpm install`.
- [ ] `pnpm -r --workspace-concurrency=1 test` en verde: 176 pruebas.
- [ ] `pnpm dev` o sitio desplegado.
- [ ] Test de `CandidatosPage` ensayado en vivo.
- [ ] Puedo crear un test desde cero en menos de 3 minutos.
- [ ] Puedo describir 5 tests existentes.
- [ ] Puedo abrir `App.tsx`, `Layout.tsx`, `RutaPrivada.tsx` y explicarlos.
- [ ] Capturas o video de respaldo si falla internet.

## 15. Evidencia Git

| Commit | Qué demuestra |
|---|---|
| `022938c` | Portal público, formulario y revisión interna. |
| `6261408` | Tabla y API de postulaciones. |
| `87e0925` | Esquema versionado y datos iniciales. |
| `fe1dc23` | Asistente Salmi con guardrails. |
| `8eb76b7` | Rediseño responsive. |
| `5bc260f`, `d3416db` | k3s, Flux e imágenes. |

---

[Informe formal](../informes/INFORME_VICENTE.md) · [Índice de documentación](../README.md).
