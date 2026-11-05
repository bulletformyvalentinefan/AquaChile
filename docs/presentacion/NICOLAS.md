<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="170">
</p>

<h1 align="center">Guía de estudio y defensa · Nicolás Irarrazabal</h1>

<p align="center">
  <b>Desarrollador Backend · QA y Requisitos</b><br>
  DSY1104 Desarrollo Fullstack II · Evaluación Parcial 2 · 10 minutos
</p>

<p align="center">
  <a href="../informes/INFORME_NICOLAS.md">Informe formal de participación</a>
</p>

---

## 1. Resumen del producto

> "Presentamos AquaChile, una plataforma desplegada y operativa para gestionar reclutamiento y evaluación psicolaboral. No es una maqueta: las operaciones persisten en PostgreSQL/Supabase. El producto está en `https://aquachile.plop.blog` y usa datos de prueba controlados para no exponer información personal real."

**Flujo:** el postulante envía sus antecedentes, el analista hace el triaje, se crea el candidato y la solicitud, el evaluador registra la evaluación y el sistema cierra la solicitud y mueve el Planner a `Informe enviado`.

## 2. Mi rol

**Desarrollador Backend · QA y Requisitos.** Implementé la base del backend Express, el módulo de solicitudes, las validaciones compartidas, la matriz de pruebas y parte de la documentación y del CI. También conecté pantallas del frontend con la API.

| Área | Mi aporte | Evidencia |
|---|---|---|
| Base del backend | Express, TypeScript, PostgreSQL, errores y configuración | `4f9533e` |
| API de solicitudes | Rutas, controlador, servicio, repositorio y modelo | `fa85675` |
| Frontend de solicitudes | Listado, formulario, detalle y navegación | `9805625` |
| Validaciones | Candidato, solicitud, evaluación y postulación | `validaciones.ts` |
| Pruebas | Transiciones, dashboard, rate limiting, asistente | `bcff65d`, `a85df85`, `4602410` |
| Requisitos y CI | Flujo, documentación y jobs de pruebas | `83dea6a` |

**Lo que no debo decir:** "solo hice tests". También implementé backend, frontend y reglas de negocio.

## 3. Cómo cubro la rúbrica

| Indicador | Peso | Dónde lo cubro |
|---|---|---|
| IE2.1.3 · Diseño con framework JS | 15% | Flujo frontend → API → base |
| IE2.1.4 · Componentes, props, estados y responsive | 20% | `CandidatoFormPage`, formularios y validaciones |
| IE2.2.2 · Pruebas unitarias | 15% | Test en vivo de `CandidatoFormPage` |
| IE2.3.2 · Proceso de testeo | 10% | Mocks, Testing Library, Vitest y CI |

La entrega grupal (40%) se respalda con el [README](../../README.md), el [ERS](../frontend/ERS.md) y la [cobertura](../frontend/COBERTURA_TESTING.md).

## 4. Guion de 10 minutos

| Minuto | Qué digo o muestro |
|---|---|
| 0:00–0:30 | Saludo, rol y objetivo. |
| 0:30–1:30 | Problema, solución, roles y flujo. |
| 1:30–3:30 | **Código**: rutas, servicio, validaciones y formulario. |
| 3:30–6:30 | **Tests**: describir la suite, crear un test y ejecutarlo. |
| 6:30–8:00 | Recorrido: candidatos, solicitudes y cambio de estado. |
| 8:00–9:00 | Pruebas de API, mocks y CI. |
| 9:00–10:00 | Requisitos, pendientes y cierre. |

## 5. Código importante

### Rutas y permisos

`backend/src/modules/solicitudes/solicitudes.routes.ts:10`

```ts
r.get('/', c.listar);
r.get('/:id', c.obtener);
r.post('/', exigirRol('admin', 'analista'), c.crear);
r.put('/:id', exigirRol('admin', 'analista'), c.actualizar);
r.patch('/:id/estado', exigirRol('admin', 'evaluador'), c.cambiarEstado);
r.patch('/:id/planner', exigirRol('admin', 'analista', 'evaluador'), c.moverPlanner);
```

**Qué explicar:** cada ruta declara el método y el rol; `exigirRol` corta con 401/403 antes del controlador.

`backend/src/middleware/sesion.ts:28`

```ts
const usuario = res.locals.usuario as Usuario | undefined;
if (!usuario) {
  res.status(401).json({ error: 'Inicia sesión para continuar' });
  return;
}
if (roles.length > 0 && !roles.includes(usuario.rol)) {
  res.status(403).json({ error: 'No tienes permisos para esta acción' });
  return;
}
```

**Qué explicar:** el backend no confía en el rol que envía el navegador; lo resuelve desde la base con el `x-usuario-id`.

### Validaciones

`frontend/src/lib/validaciones.ts:11`

```ts
const nombre = c.nombre.trim();
if (nombre.length < 3) e.nombre = 'El nombre debe tener al menos 3 caracteres';
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo.trim())) e.correo = 'Ingresa un correo válido';
if (!/^\+56 9 \d{4} \d{4}$/.test(normalizarTelefono(c.telefono))) e.telefono = 'Ingresa un celular chileno válido: +56912345678 o +56 9 1234 5678';
if (!(FAMILIAS_CARGO as readonly string[]).includes(c.familia)) e.familia = 'Selecciona una familia de cargo';
```

**Qué explicar:** son funciones puras y fáciles de probar; el backend vuelve a validar con Zod. `normalizarTelefono` acepta `+56912345678` y `+56 9 1234 5678`.

### Formulario

`frontend/src/pages/CandidatoFormPage.tsx:23`

```tsx
const [form, setForm] = useState<NuevoCandidato>(VACIO);
const [intentado, setIntentado] = useState(false);
const [enviando, setEnviando] = useState(false);
const [errorServidor, setErrorServidor] = useState<string | null>(null);
const [erroresServidor, setErroresServidor] = useState<Errores<NuevoCandidato>>({});
```

`CandidatoFormPage.tsx:75`

```tsx
async function onSubmit(e: FormEvent) {
  e.preventDefault();
  setIntentado(true);
  if (Object.keys(validarCandidato(form)).length) return;
  setEnviando(true);
  setErrorServidor(null);
  try {
    if (id) await apiCandidatos.actualizar(id, form);
    else await apiCandidatos.crear(form);
    navigate('/candidatos');
  } catch (err) {
    setErrorServidor(mensajeError(err));
    if (err instanceof ErrorApi) setErroresServidor(err.campos);
    setEnviando(false);
  }
}
```

**Qué explicar:** `onSubmit` evita el envío nativo, valida en cliente, llama a la API y navega solo si todo sale bien.

### Cliente HTTP

`frontend/src/api/cliente.ts:18`

**Qué explicar:** `pedir<T>` arma la URL, agrega `x-usuario-id`, parsea JSON y convierte errores HTTP en `ErrorApi`. Todas las llamadas pasan por ahí.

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
4. Renderizar con `renderEn`.
5. Buscar con `getByRole`, `getByLabelText` o `findByText`.
6. Interactuar con `userEvent`.
7. Esperar con `findBy` o `waitFor`.
8. Afirmar con `expect`.
9. Ejecutar solo el archivo.

```bash
pnpm --filter frontend exec vitest run src/pages/CandidatoFormPage.test.tsx
```

### Errores comunes

- No usar `await` con `userEvent` o `findBy`.
- Mockear una ruta distinta a la que importa la pantalla.
- Buscar por clase CSS en vez de rol o etiqueta.
- Olvidar `renderEn` y quedarse sin router o sesión.
- Usar `getBy` cuando el contenido aparece después de una petición.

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

**Técnicas:** `vi.mock` aísla la API; `renderEn` aporta router y sesión; `userEvent` simula al usuario; `waitFor` espera el resultado; Supertest prueba la API con repositorios en memoria.

## 8. Test en vivo asignado

`frontend/src/pages/CandidatoFormPage.test.tsx:29`:

```tsx
it('valida los campos al enviar vacío', async () => {
  renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
  await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));
  expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
  expect(api.crear).not.toHaveBeenCalled();
});
```

**Qué explicar:** un clic basta para que `setIntentado(true)` active `validarCandidato`; el correo vacío muestra el mensaje de `validaciones.ts` y `api.crear` nunca se llama, o sea que no se crea nada en la base. En vivo puedo cambiar `:12` para romper el regex y ver cómo falla la prueba.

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

1. `/login` → analista.
2. `/candidatos` → buscar.
3. `/candidatos/nuevo` → enviar vacío y ver errores.
4. Completar con datos válidos y guardar.
5. `/solicitudes/nueva` → crear solicitud.
6. `/solicitudes` → filtrar y abrir detalle.
7. `/solicitudes/:id` → cambiar a `En proceso`.
8. Verificar que jefatura no ve acciones de escritura.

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
| Condicionales | `CandidatoFormPage.tsx:40` | Permisos, carga y errores. |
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

1. **¿Cómo fluye una solicitud?** UI → `apiSolicitudes` → `cliente.ts` → Express → controlador → servicio → repositorio → SQL.
2. **¿Dónde se validan los roles?** En la UI con `puede()` y en el backend con `exigirRol`.
3. **¿Qué es un repositorio en memoria?** Un fake que reemplaza PostgreSQL en las pruebas de API.
4. **¿Qué prueba la matriz de transiciones?** Que solo se permitan cambios válidos y que un rol sin permiso reciba 403.
5. **¿Qué es un mock?** Reemplazar una dependencia real por una función controlada; en frontend se usa `vi.mock`.
6. **¿Qué es `vi.hoisted`?** Declara el mock antes de que se evalúen los imports.
7. **¿Qué es `renderEn`?** Un helper que envuelve la página en `MemoryRouter` y `SesionProvider`.
8. **¿Qué hace el CI?** Ejecuta pruebas y build de frontend, backend y asistente; si algo falla, no se publican imágenes.
9. **¿Qué falta?** E2E persistido, RLS por usuario, Storage y auditoría.

## 13. Errores que debo evitar

- Decir "solo hice pruebas".
- Explicar tests sin mostrar el código que prueban.
- Confundir Vitest con Vite.
- Confundir mock con fake o con datos reales.
- Prometer cobertura del 100%.
- Usar el número de commits como argumento.

## 14. Checklist

- [ ] `pnpm install`.
- [ ] `pnpm -r --workspace-concurrency=1 test` en verde: 176 pruebas.
- [ ] Test de `CandidatoFormPage` ensayado en vivo.
- [ ] Puedo crear un test desde cero en menos de 3 minutos.
- [ ] Puedo describir 5 tests existentes.
- [ ] Puedo abrir `solicitudes.routes.ts`, `sesion.ts` y `validaciones.ts` y explicarlos.
- [ ] Flujo candidato → solicitud → estado probado.
- [ ] Capturas o video de respaldo.

## 15. Evidencia Git

| Commit | Qué demuestra |
|---|---|
| `4f9533e` | Base Express, PostgreSQL, configuración y errores. |
| `fa85675` | API REST completa de solicitudes. |
| `9805625` | Listado, formulario y detalle. |
| `bcff65d` | Matriz de transiciones. |
| `a85df85` | Rate limiting y proxies confiables. |
| `4602410` | Validaciones y flujo de formularios. |

---

[Informe formal](../informes/INFORME_NICOLAS.md) · [Índice de documentación](../README.md).
