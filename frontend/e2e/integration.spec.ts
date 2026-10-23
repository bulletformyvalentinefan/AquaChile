import { test as base, expect, type Page } from '@playwright/test';

// Real browser + real app in API mode + local simulated HTTP integration.
// This suite does NOT verify Supabase persistence, JWT validation or backend RBAC.
const test = base.extend<{ network: { calls: string[]; unexpected: string[] } }>({
  network: [async ({ context }, use) => {
    const network = { calls: [] as string[], unexpected: [] as string[] };
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === 'http://localhost:4317') return route.continue();
      if (url.origin === 'http://127.0.0.1:4318') {
        network.calls.push(`${request.method()} ${url.pathname}`);
        const allowed = ['/auth/v1/token', '/auth/v1/logout', '/auth/v1/user', '/api/me', '/api/solicitudes', '/api/postulaciones', '/api/metricas'];
        if (allowed.includes(url.pathname)) {
          const response = await route.fetch({ maxRedirects: 0 });
          return route.fulfill({ response });
        }
      }
      // Fonts are optional assets, never fetched from Google's remote servers.
      else if (['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) return route.fulfill({ body: '', contentType: 'text/css' });
      network.unexpected.push(request.url());
      await route.abort('blockedbyclient');
    });
    await use(network);
    expect(network.unexpected, 'No remote services or unhandled API routes').toEqual([]);
  }, { auto: true }],
});

async function login(page: Page, path = '/bandeja') {
  await page.goto(path);
  await page.getByLabel('Correo', { exact: true }).fill('e2e@example.invalid');
  await page.getByLabel('Contrasena').fill('synthetic-password');
  await page.getByRole('button', { name: 'Iniciar sesion', exact: true }).click();
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'No critical document overflow').toBeLessThanOrEqual(2);
}

test('anonymous protected routes show login, never request internal data', async ({ page, network }) => {
  for (const path of ['/bandeja', '/metricas', '/admin']) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Iniciar sesion', exact: true })).toBeVisible();
    await noOverflow(page);
  }
  expect(network.calls).toEqual([]);
});

test('synthetic login POST -> profile -> list, reload restores session, logout blocks navigation', async ({ page, network }) => {
  await login(page);
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toBeVisible();
  const token = network.calls.indexOf('POST /auth/v1/token');
  const profile = network.calls.indexOf('GET /api/me');
  const list = network.calls.indexOf('GET /api/solicitudes');
  expect(token).toBeGreaterThanOrEqual(0);
  expect(profile).toBeGreaterThan(token);
  expect(list).toBeGreaterThan(profile);
  await page.reload();
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toBeVisible();
  await noOverflow(page);
  expect(network.calls.filter((call) => call === 'POST /auth/v1/token')).toHaveLength(1);
  await page.getByRole('button', { name: 'Cerrar sesion', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Iniciar sesion', exact: true })).toBeVisible();
  expect(network.calls).toContain('POST /auth/v1/logout');
  const afterLogout = network.calls.length;
  await page.goto('/metricas');
  await expect(page.getByRole('button', { name: 'Iniciar sesion', exact: true })).toBeVisible();
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toHaveCount(0);
  expect(network.calls.slice(afterLogout)).toEqual([]);
});

test('denied permissions block direct URLs and metrics requests', async ({ page, network }) => {
  await page.route('**/api/me', (route) => route.fulfill({ json: { id: 'synthetic-denied', email: 'e2e@example.invalid', nombre: 'Sin permisos', rol: 'evaluador', permisos: [] } }));
  await login(page, '/metricas');
  await expect(page.getByRole('alert')).toHaveText('Sin permiso para acceder a esta seccion.');
  await page.goto('/admin');
  await expect(page.getByRole('alert')).toHaveText('Sin permiso para acceder a esta seccion.');
  expect(network.calls.some((call) => call.includes('/api/metricas') || call.includes('/api/solicitudes'))).toBe(false);
});

test('list network error never falls back to demo fixtures; retry recovers', async ({ page }) => {
  let failing = true;
  await page.route('**/api/solicitudes?*', (route) => failing ? route.abort('failed') : route.fallback());
  await login(page);
  await expect(page.getByRole('alert')).toContainText('No se pudieron cargar los datos');
  await expect(page.getByRole('heading', { name: 'Bandeja (0)', exact: true })).toBeVisible();
  await expect(page.locator('tbody input')).toHaveCount(0);
  failing = false;
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('profile network failure blocks internal loading until retry', async ({ page, network }) => {
  let failing = true;
  await page.route('**/api/me', (route) => failing ? route.abort('failed') : route.fallback());
  await login(page);
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar el perfil');
  expect(network.calls).not.toContain('GET /api/solicitudes');
  failing = false;
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toBeVisible();
});

test('metrics use synthetic API aggregates, not demo totals', async ({ page }) => {
  await login(page, '/metricas');
  const total = page.getByRole('heading', { name: 'Total del servidor', exact: true }).locator('..');
  await expect(total).toContainText('37');
  await expect(page.getByText('755', { exact: true })).toHaveCount(0);
});

test('public application has no internal requests or false success, including forced submit', async ({ page, network }) => {
  await page.goto('/postular');
  await expect(page.getByRole('heading', { name: 'Postula a una oportunidad' })).toBeVisible();
  await expect(page.getByRole('button', { name: /no disponible/ })).toBeDisabled();
  await page.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(page.getByText(/La recepci.n de documentos est. pendiente de habilitaci.n/, { exact: false })).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Postula a una oportunidad' })).toBeVisible();
  await expect(page.getByText(/Demo: postulaci.n simulada/, { exact: true })).toHaveCount(0);
  await noOverflow(page);
  expect(network.calls).toEqual([]);
});

test('double login submit sends only one auth POST', async ({ page, network }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/auth/v1/token?*', async (route) => { await pending; await route.fallback(); });
  await page.goto('/bandeja');
  await page.getByLabel('Correo', { exact: true }).fill('e2e@example.invalid');
  await page.getByLabel('Contrasena').fill('synthetic-password');
  await page.locator('form').evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page.getByRole('button', { name: 'Ingresando...' })).toBeDisabled();
  release();
  await expect(page.locator('input[value="Candidato E2E sintetico"]')).toBeVisible();
  expect(network.calls.filter((call) => call === 'POST /auth/v1/token')).toHaveLength(1);
});

test('administracion conserva sus paneles sin desbordar en movil y escritorio', async ({ page }) => {
  await page.route('**/api/me', (route) => route.fulfill({ json: { id: 'synthetic-admin', email: 'e2e@example.invalid', nombre: 'Admin sintetico', rol: 'admin', permisos: ['usuarios:gestionar'] } }));
  await login(page, '/admin');
  const template = page.getByRole('heading', { name: /Plantilla gen.rica/ }).locator('..');
  const audit = page.getByRole('heading', { name: 'Auditoría (eventos)', exact: true }).locator('..');
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(template).toBeVisible();
    await expect(audit).toBeVisible();
    await noOverflow(page);
    const first = (await template.boundingBox())!;
    const second = (await audit.boundingBox())!;
    if (width === 360) expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    else expect(second.x).toBeGreaterThan(first.x);
  }
});

test('el detalle del Planner mantiene el foco, cierra con Escape y no inventa puntuaciones', async ({ page }) => {
  await login(page, '/planner');
  const card = page.getByRole('button', { name: 'Ver detalle de Candidato E2E sintetico', exact: true });
  await expect(card).toBeVisible();
  await card.focus();
  await card.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Candidato E2E sintetico', exact: true });
  await expect(dialog).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Cerrar detalle', exact: true });
  const last = dialog.getByRole('button', { name: 'Agendar / Enviar', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await dialog.getByRole('button', { name: 'Informe selección', exact: true }).click();
  await expect(dialog.getByText(/Evaluaci.n no disponible/)).toBeVisible();
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await noOverflow(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(card).toBeFocused();
  await card.press('Space');
  await expect(dialog).toBeVisible();
  await close.click();
  await expect(card).toBeFocused();
});

test('una direccion inexistente permite llegar al portal publico sin consultar datos internos', async ({ page, network }) => {
  await page.goto('/ruta-inexistente');
  await expect(page.getByRole('heading', { name: 'Página no encontrada', exact: true })).toBeVisible();
  await noOverflow(page);
  await page.getByRole('link', { name: 'Ir a postular', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Postula a una oportunidad' })).toBeVisible();
  expect(network.calls).toEqual([]);
});
