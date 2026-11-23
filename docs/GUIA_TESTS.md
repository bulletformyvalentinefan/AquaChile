# Guía de pruebas

## Regla principal

**4 o 5 tests por pantalla.** Un test debe probar una sola idea y leerse en menos de un minuto.

- Archivo por pantalla: `CandidatosPage.test.tsx`.
- Menos de 65 líneas por archivo.
- Nombres en español y descriptivos.
- Sin comentarios línea por línea.
- Sin snapshots ni pruebas de clases CSS.

## Herramientas

- **Vitest**: `describe`, `it`, `expect`, `vi`.
- **React Testing Library**: `render`, `screen`.
- **user-event**: clics, escritura y selects.
- **MemoryRouter**: para páginas con `Link`, `useNavigate` o `useParams`.
- **Supertest**: solo para endpoints del backend.

## Apoyo existente

- `frontend/src/test/utils.tsx`: `renderEn`, `CANDIDATO`, `solicitud`, `usuarioCon`.
- `backend/src/test/fakes.ts`: `reposEnMemoria`, `como`, `ANALISTA`, `EVALUADORA`.

`renderEn` ya envuelve la página en `MemoryRouter` y `SesionProvider`.

## Qué probar en cada pantalla

1. El título o encabezado principal.
2. Los datos o etiquetas más importantes.
3. El estado vacío o de carga.
4. Una interacción simple: clic, búsqueda o envío.
5. Un error de API o de validación, si aplica.

No probar estilos, clases, posiciones ni detalles internos.

## Ejemplo: listado

```tsx
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CANDIDATO, renderEn } from '../test/utils';
import { CandidatosPage } from './CandidatosPage';

const api = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../api/candidatos', () => ({ apiCandidatos: api }));

beforeEach(() => api.listar.mockResolvedValue([CANDIDATO]));

describe('CandidatosPage', () => {
  it('muestra el título y los datos', async () => {
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(screen.getByRole('heading', { name: 'Candidatos' })).toBeInTheDocument();
    expect(await screen.findByText('Pedro Ficticio')).toBeInTheDocument();
  });

  it('muestra el estado vacío', async () => {
    api.listar.mockResolvedValue([]);
    renderEn(<CandidatosPage />, { ruta: '/candidatos' });
    expect(await screen.findByText('Aún no hay candidatos registrados.')).toBeInTheDocument();
  });
});
```

Con eso ya tienes dos tests. Agrega tres más: búsqueda, botón de registro y error de API.

## Ejemplo: formulario

```tsx
it('muestra los errores al enviar vacío', async () => {
  renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
  await userEvent.click(screen.getByRole('button', { name: 'Guardar candidato' }));
  expect(screen.getByText('Ingresa un correo válido')).toBeInTheDocument();
});

it('muestra el error del backend', async () => {
  api.crear.mockRejectedValue(new ErrorApi(409, 'Correo duplicado', { correo: 'Correo duplicado' }));
  renderEn(<CandidatoFormPage />, { ruta: '/candidatos/nuevo' });
  await completarFormulario();
  expect(await screen.findByText('Correo duplicado')).toBeInTheDocument();
});
```

## Navegación

Para probar un enlace:

```tsx
const link = screen.getByRole('link', { name: 'Editar' });
expect(link).toHaveAttribute('href', '/candidatos/123');
```

Para probar un cambio de pantalla, declara las rutas:

```tsx
render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route path="/" element={<InicioPage />} />
      <Route path="/candidatos" element={<p>Listado</p>} />
    </Routes>
  </MemoryRouter>,
);
```

## Backend

4 o 5 tests por módulo, con Supertest y repositorios en memoria:

```ts
const app = crearApp(reposEnMemoria());

it('lista los candidatos', async () => {
  const r = await request(app).get('/api/candidatos').set(como());
  expect(r.status).toBe(200);
});

it('rechaza crear sin sesión', async () => {
  const r = await request(app).post('/api/candidatos').send({});
  expect(r.status).toBe(401);
});
```

Usa `como(ANALISTA)` o `como(EVALUADORA)` para probar roles.

## Checklist

- [ ] 4 o 5 tests por pantalla o módulo.
- [ ] Título, datos, vacío, interacción y error cubiertos.
- [ ] `getByRole` o `getByLabelText` antes que `querySelector`.
- [ ] `await` en `userEvent` y `findBy`.
- [ ] API simulada con `vi.mock`.
- [ ] Menos de 65 líneas por archivo.
- [ ] `pnpm -r test` y `pnpm -r build` en verde.

## Comandos

```bash
pnpm --filter frontend test
pnpm --filter backend test
pnpm -r test
pnpm -r build
```

## Estado actual

Al 2026-11-23 la suite suma **76 archivos y 404 pruebas en verde**: 36 archivos y 180 pruebas de frontend, 33 y 186 de backend, y 7 y 38 del asistente. Las pantallas tienen entre 2 y 5 pruebas según su complejidad; no se fuerza un número fijo. `passWithNoTests` ya no está activo: si no hay tests, el comando falla.

El detalle por archivo está en [COBERTURA_TESTING.md](frontend/COBERTURA_TESTING.md). Las pruebas antiguas quedaron en el historial de Git (commit `c1c105d`) por si hay que recuperar algún caso.
