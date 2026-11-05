<p align="center">
  <img src="../../frontend/public/img/aquachilemarca.png" alt="AquaChile" width="170">
</p>

<h1 align="center">Guía de estudio y defensa · Jeremy Ibáñez</h1>

<p align="center">
  <b>DBA · Soporte Full-stack y Datos</b><br>
  DSY1104 Desarrollo Fullstack II · Evaluación Parcial 2 · 10 minutos
</p>

<p align="center">
  <a href="../informes/INFORME_JEREMY.md">Informe formal de participación</a>
</p>

---

## 1. Resumen del producto

> "Presentamos AquaChile, una plataforma desplegada y operativa para gestionar reclutamiento y evaluación psicolaboral. No es una maqueta: las operaciones persisten en PostgreSQL/Supabase. El producto está en `https://aquachile.plop.blog` y usa datos de prueba controlados para no exponer información personal real."

**Flujo:** el postulante envía sus antecedentes, el analista hace el triaje, se crea el candidato y la solicitud, el evaluador registra la evaluación y el sistema cierra la solicitud y mueve el Planner a `Informe enviado`.

## 2. Mi rol

**DBA · Soporte Full-stack y Datos.** Administré el proyecto de Supabase, creé y validé las migraciones, el seed y las políticas de acceso. También implementé el módulo de documentos, las tablas de Planner y conversaciones, y las pantallas de Planner y Archivos.

| Área | Mi aporte | Evidencia |
|---|---|---|
| Supabase | Proyecto, migraciones, seed y validación de cambios | `3d20651`, `267c8c0` |
| Planner | Etapa persistente, fecha de entrevista y tablero | `20261104120000_planner_documentos.sql`, `9d1a558` |
| Documentos | Modelo, carga, extracción de texto y descarga | `8840a40`, `c05f346`, `5016030` |
| Cierre automático | Trigger que finaliza la solicitud y mueve el Planner | `20261104150000_trigger_informe_enviado.sql` |
| Asistente | Tablas de conversaciones e historial | `46b0eb6` |
| Pruebas | Documentos, Planner y persistencia | `5016030`, `9d1a558` |

**Lo que no debo decir:** "solo toqué la base de datos". También implementé backend, pantallas y pruebas.

## 3. Cómo cubro la rúbrica

| Indicador | Peso | Dónde lo cubro |
|---|---|---|
| IE2.1.3 · Diseño con framework JS | 15% | Modelo de datos y cómo alimenta la app |
| IE2.1.4 · Componentes, props, estados y responsive | 20% | `PlannerPage`, `ArchivosPage` y persistencia |
| IE2.2.2 · Pruebas unitarias | 15% | Test en vivo de `PlannerPage` |
| IE2.3.2 · Proceso de testeo | 10% | Mocks, persistencia y validación de cambios |

La entrega grupal (40%) se respalda con el [README](../../README.md), el [ERS](../frontend/ERS.md) y la [cobertura](../frontend/COBERTURA_TESTING.md).

## 4. Guion de 10 minutos

| Minuto | Qué digo o muestro |
|---|---|
| 0:00–0:30 | Saludo, rol y objetivo. |
| 0:30–1:30 | Problema, solución, roles y flujo. |
| 1:30–3:30 | **Código**: migraciones, trigger, documentos y Planner. |
| 3:30–6:30 | **Tests**: describir la suite, crear un test y ejecutarlo. |
| 6:30–8:00 | Recorrido: `/planner`, `/archivos` y persistencia. |
| 8:00–9:00 | RLS, integridad y validación de cambios. |
| 9:00–10:00 | Pendientes y cierre. |

## 5. Código importante

### Migración de Planner y documentos

`supabase/migrations/20261104120000_planner_documentos.sql`

```sql
alter table public.solicitudes
  add column etapa_planner text not null default 'Evaluación Recibida'
    check (etapa_planner in (
      'Evaluación Recibida',
      'Entrevista Agendada',
      'Entrevista Realizada',
      'Informe enviado'
    )),
  add column fecha_entrevista date;

create table public.documentos (
  id              uuid primary key default gen_random_uuid(),
  solicitud_id    uuid not null references public.solicitudes (id) on delete cascade,
  tipo            text not null check (tipo in ('cv', 'entrevista', 'informe')),
  ...
  contenido       bytea not null,
  ...
);
```

**Qué explicar:** la etapa del Planner y la fecha viven en la solicitud; `documentos` se relaciona con `solicitudes` y borra en cascada. Los `check` protegen los valores válidos.

### Trigger de cierre

`supabase/migrations/20261104150000_trigger_informe_enviado.sql`

```sql
if new.estado = 'Completada' then
  update public.solicitudes
     set estado = 'Finalizada',
         etapa_planner = 'Informe enviado',
         actualizado_en = now()
   where id = new.solicitud_id
     and (estado <> 'Finalizada' or etapa_planner <> 'Informe enviado');
end if;
```

**Qué explicar:** al completar la evaluación, la base garantiza la coherencia: no depende de que el frontend haga dos llamadas.

### Documentos

`backend/src/modules/documentos/documentos.service.ts`

```ts
if (!archivo.contenido.length) throw new HttpError(400, 'El archivo está vacío');
if (archivo.contenido.length > MAX_BYTES) throw new HttpError(413, 'El archivo supera los 5 MB');
if (!EXTENSIONES[tipo].some((ext) => nombreOriginal.toLowerCase().endsWith(ext))) {
  throw new HttpError(400, `Formato no permitido. Usa ${EXTENSIONES[tipo].join(', ')}`);
}
```

**Qué explicar:** el backend valida tamaño, extensión y MIME; no confía en el navegador. El texto se extrae para que Salmi pueda leer el documento.

### Planner

`frontend/src/pages/PlannerPage.tsx:42`

```tsx
async function mover(id: string, etapa: Columna, fechaEntrevista?: string) {
  setGuardando(true);
  setErrorAccion('');
  try {
    await apiSolicitudes.moverPlanner(id, etapa, fechaEntrevista);
    setAviso(`Movida a ${etapa}`);
    await recargar();
  } catch (e) {
    setErrorAccion(mensajeError(e));
  } finally {
    setGuardando(false);
  }
}
```

**Qué explicar:** el frontend no cambia la etapa localmente como si fuera verdad; llama a la API y recarga desde la base. Así se demuestra persistencia.

`frontend/src/pages/ArchivosPage.tsx:37`

**Qué explicar:** agrupa por responsable, mes y postulante; sube y descarga documentos autenticados. La descarga pasa por `/api/documentos/:id/download`.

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
pnpm --filter frontend exec vitest run src/pages/PlannerPage.test.tsx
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

**Técnicas:** `vi.mock` aísla la API; `renderEn` aporta router y sesión; `fireEvent` simula arrastre; `userEvent` simula clics; `waitFor` espera la API.

## 8. Test en vivo asignado

`frontend/src/pages/PlannerPage.test.tsx:25`:

```tsx
it('pide la fecha y persiste el movimiento al soltar en Entrevista Agendada', async () => {
  renderEn(<PlannerPage />, { ruta: '/planner' });

  const nombre = await screen.findByText('Pedro Ficticio');
  const card = nombre.closest('[draggable="true"]');
  expect(card).not.toBeNull();

  fireEvent.dragStart(card!);
  fireEvent.drop(screen.getByText('Entrevista Agendada').parentElement!);

  const fecha = await screen.findByLabelText('Fecha de entrevista');
  fireEvent.change(fecha, { target: { value: '2026-11-10' } });
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

  await waitFor(() => expect(api.moverPlanner).toHaveBeenCalledWith('s1', 'Entrevista Agendada', '2026-11-10'));
});
```

**Qué explicar:** la API está mockeada, así que no se necesita base. `fireEvent.dragStart`/`drop` simulan el arrastre, el modal pide la fecha y `waitFor` comprueba que `moverPlanner` recibe id, etapa y fecha; el backend guarda y al recargar el Planner el movimiento persiste. En otra prueba del archivo se verifica el error del servidor cuando la transición no es válida.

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
2. `/postulaciones` → aceptar.
3. `/solicitudes` → abrir la solicitud.
4. `/solicitudes/:id` → `En proceso`.
5. Evaluación `Completada`.
6. `/planner` → `Informe enviado`.
7. `/archivos` → subir un PDF de prueba.
8. Recargar → verificar documento y descarga.
9. `/panel` → indicador actualizado.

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
| `useState` | `pages/PlannerPage.tsx:14` | Filtros, arrastre, avisos y fecha. |
| `useMemo` | `PlannerPage.tsx:24` | Agrupa y filtra expedientes. |
| `map()` | `PlannerPage.tsx:159` | Genera tarjetas con `key`. |
| Eventos | `PlannerPage.tsx:56` | `soltar()` al soltar la tarjeta, `onDragStart`, `onChange`. |
| Condicionales | `PlannerPage.tsx:131` | Cargando, error, columnas y vacío. |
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

1. **¿Qué es RLS?** Row Level Security: restringe filas por usuario. Está habilitado sin políticas; la Data API queda denegada y solo accede el backend.
2. **¿Cómo validas una migración?** Reviso SQL, `db push --dry-run`, aplico en prueba, verifico y recién acepto.
3. **¿Qué pasa al completar una evaluación?** Un trigger cambia la solicitud a `Finalizada` y el Planner a `Informe enviado`.
4. **¿Por qué `bytea`?** Es privado y funcional para el MVP; el siguiente paso es Storage con URLs firmadas y retención.
5. **¿Cómo sabes que un dato persistió?** Recargo y vuelvo a consultar la API; no confío en el estado local.
6. **¿Qué es un mock?** Reemplazar una dependencia real por una función controlada.
7. **¿Qué es `renderEn`?** Envuelve la pantalla en router y sesión para probarla.
8. **¿Qué falta?** Storage, retención, auditoría, notificaciones y RLS por usuario.

## 13. Errores que debo evitar

- Decir "solo hice la base de datos".
- Mostrar SQL sin explicar la regla de negocio.
- Confundir el Planner interno con Microsoft Planner.
- Decir que RLS ya tiene políticas por usuario.
- Decir que los documentos están en Storage: están en `bytea`.
- Usar el número de commits como argumento.

## 14. Checklist

- [ ] `pnpm install`.
- [ ] `pnpm -r --workspace-concurrency=1 test` en verde: 176 pruebas.
- [ ] Test de `PlannerPage` ensayado en vivo.
- [ ] Puedo crear un test desde cero en menos de 3 minutos.
- [ ] Puedo describir 5 tests existentes.
- [ ] Puedo abrir la migración del Planner, el trigger y `documentos.service.ts`.
- [ ] Flujo Planner → evaluación → Informe enviado probado.
- [ ] Carga y descarga de un documento probada.
- [ ] Capturas o video de respaldo.

## 15. Evidencia Git

| Commit | Qué demuestra |
|---|---|
| `3d20651`, `267c8c0` | Migración de Planner y documentos. |
| `6e43925` | Trigger de cierre. |
| `8840a40` | Texto extraído en documentos. |
| `46b0eb6` | Tablas de conversaciones. |
| `9d1a558` | Pantalla del Planner. |
| `c05f346` | Pantalla de Archivos. |
| `5016030` | Pruebas de documentos. |

---

[Informe formal](../informes/INFORME_JEREMY.md) · [Índice de documentación](../README.md).
