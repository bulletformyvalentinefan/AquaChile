# Manual de presentación — Parcial 2

**Evaluación:** DSY1104 Desarrollo Fullstack II · 30% de la asignatura.
**Modalidad:** 10 minutos por integrante.
**Equipo:** Vicente Herrera, Nicolás Irarrazabal y Jeremy Ibáñez.

Este guion reemplaza el manual anterior, que describía rutas y una estructura que ya no existen. La implementación vigente usa React + Vite + TypeScript + Tailwind y las rutas reales de `frontend/src/App.tsx`.

> **Guiones individuales:** [Vicente](../presentacion/VICENTE.md) · [Nicolás](../presentacion/NICOLAS.md) · [Jeremy Ibáñez](../presentacion/JEREMY.md). Este documento queda como guía general de la presentación.

## 1. Reparto sugerido

| Integrante | Enfoque | Pantalla para el test en vivo |
|---|---|---|
| Vicente | Arquitectura, rutas, por qué React/Vite/TypeScript/Tailwind | `CandidatosPage` |
| Nicolás | Backend, validaciones, componentes y estado | `CandidatoFormPage` |
| Jeremy Ibáñez | Datos, persistencia, Planner y documentos | `PlannerPage` |

La evaluación es individual: los tres deben poder explicar la estructura general, los roles y el proceso de testing.

## 2. Guion de 10 minutos

| Minuto | Contenido |
|---|---|
| 0:00–0:30 | Problema, solución y datos de prueba. |
| 0:30–1:30 | Roles y flujo completo. |
| 1:30–3:30 | Código: dos o tres archivos clave. |
| 3:30–6:30 | Tests: describir la suite, crear un test y ejecutarlo. |
| 6:30–8:00 | Recorrido de una pantalla y persistencia. |
| 8:00–9:00 | Mocks, Testing Library, cobertura y CI. |
| 9:00–10:00 | Pendientes y cierre. |

## 3. Estructura del frontend

```text
frontend/src/
├── main.tsx          BrowserRouter + SesionProvider
├── App.tsx           Rutas públicas y privadas
├── pages/            Una pantalla por ruta
├── components/       UI reutilizable y componentes de dominio
├── context/          Sesión y permisos por rol
├── api/              Un módulo por recurso
├── lib/              Tipos, catálogos, validaciones y useCarga
└── test/             Setup y helpers de render
```

Frase clave:

> "Separé por responsabilidad: las páginas componen, los componentes reutilizan, la API aísla HTTP, la librería concentra lógica pura y el contexto mantiene la sesión global."

## 4. Roles

| Rol | Alcance |
|---|---|
| Postulante | Solo `/postular`, sin cuenta. |
| Analista | Triaje, candidatos y solicitudes. |
| Evaluador | Evaluaciones y cambios de estado. |
| Jefatura | Consulta e indicadores. |
| Administrador | Operación completa. |

La UI oculta acciones con `puede()` (`frontend/src/context/SesionContext.tsx`), pero el backend vuelve a validar con `exigirRol`. La autenticación es simplificada de prueba: correo sin contraseña.

## 5. Recorrido mínimo

1. `/` → portada y aviso de datos de prueba.
2. `/postular` → formulario y validación en 360 px.
3. `/login` → `admin@demo.cl`, `analista@demo.cl`, `evaluador@demo.cl` o `jefatura@demo.cl`.
4. `/panel` → cuatro indicadores.
5. `/candidatos` → búsqueda, registro y edición.
6. `/solicitudes` → filtros, detalle, cambio a `En proceso` y evaluación.
7. `/postulaciones` → aceptar una postulación crea candidato y solicitud.
8. `/planner` → tablero de cuatro etapas.
9. `/archivos` → carpetas y documentos.

## 6. Test en vivo

Comando para un solo archivo:

```bash
pnpm --filter frontend exec vitest run src/pages/CandidatosPage.test.tsx
```

Comando para toda la suite:

```bash
pnpm --filter frontend test
```

### Ejemplo 1 — listado y búsqueda

Agregar dentro de `describe` en `frontend/src/pages/CandidatosPage.test.tsx`:

```tsx
it('muestra el título y filtra por búsqueda', async () => {
  renderEn(<CandidatosPage />, { ruta: '/candidatos' });

  expect(screen.getByRole('heading', { name: 'Candidatos' })).toBeInTheDocument();
  await screen.findAllByText('Pedro Ficticio');

  await userEvent.type(screen.getByLabelText('Buscar candidato'), 'pedro');

  await waitFor(() =>
    expect(api.listar).toHaveBeenLastCalledWith('pedro', { limit: 50, offset: 0 }),
  );
});
```

### Ejemplo 2 — validación de formulario

Agregar en `CandidatoFormPage.test.tsx`:

```tsx
it('rechaza un teléfono que no es celular chileno', async () => {
  renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });

  await userEvent.type(screen.getByLabelText(/Nombre/), 'María Ejemplo');
  await userEvent.type(screen.getByLabelText(/Correo/), 'maria@correo.test');
  await userEvent.type(screen.getByLabelText(/Teléfono/), '123');
  await userEvent.type(screen.getByLabelText(/Cargo al que postula/), 'Ingeniera');
  await userEvent.selectOptions(screen.getByLabelText(/Familia de cargo/), 'Profesional B C');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));

  expect(screen.getByText(/celular chileno válido/)).toBeInTheDocument();
  expect(api.crear).not.toHaveBeenCalled();
});
```

### Ejemplo 3 — indicadores

Agregar en `InicioPage.test.tsx`:

```tsx
it('muestra los indicadores del proceso', async () => {
  renderEn(<InicioPage />, { ruta: '/panel' });

  expect(await screen.findByText('6')).toBeInTheDocument();
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.getByText('1')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
});
```

## 7. Qué explicar del test

- `describe` agrupa casos; `it` describe un comportamiento.
- `renderEn` envuelve la pantalla en `MemoryRouter` y `SesionProvider`.
- `vi.mock` reemplaza la API real por un mock controlado.
- `screen.getByRole` consulta el DOM como un usuario.
- `userEvent` simula escritura y clics reales.
- `waitFor` espera el debounce de 300 ms de `BusquedaInput`.
- Vitest reutiliza la configuración de Vite; jsdom simula el navegador.

## 8. Preguntas probables

1. **¿Qué problema resuelve?** Centraliza el proceso que hoy está disperso en Excel, correo y carpetas.
2. **¿Por qué React?** Componentes reutilizables, estado local y una pantalla por ruta.
3. **¿Props vs estado?** Las props vienen del padre y no se mutan; el estado es interno.
4. **¿Dónde usas `map`?** En listados y selects, siempre con `key`.
5. **¿Dónde validas?** En `lib/validaciones.ts`; el backend revalida con Zod.
6. **¿Cómo navegas?** `BrowserRouter`, `Routes`, `Link`, `useNavigate`, `useParams` y `useSearchParams`.
7. **¿Cómo haces responsive?** Tailwind con `sm:`, `md:` y `lg:`; sidebar en escritorio y barra superior en móvil.
8. **¿Qué es un mock?** Reemplazar la API real por una función controlada.
9. **¿Qué falta?** Auth real, RLS, Storage/retención, auditoría, notificaciones y E2E.

## 9. Antes de presentar

```bash
pnpm install
pnpm --filter frontend test
pnpm --filter backend test
pnpm dev
```

- Verificar que la suite quede en verde: 75 pruebas de frontend.
- Tener abierto el sitio desplegado como respaldo: `https://aquachile.plop.blog`.
- Si no hay internet, usar capturas o un video; la app necesita backend y base de datos.
- No mostrar `docs/estudio-mercado.md` ni archivos con credenciales.
