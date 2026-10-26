import { test, expect } from '@playwright/test';

test('todas las pantallas abren sin login ni servicios externos, incluso tras recargar', async ({ page, context }) => {
  const external: string[] = [];
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://localhost:4317') return route.continue();
    if (['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) {
      return route.fulfill({ body: '', contentType: 'text/css' });
    }
    external.push(route.request().url());
    await route.abort();
  });

  for (const path of ['/', '/bandeja', '/solicitud/nueva', '/triaje', '/planner', '/archivos', '/metricas', '/admin', '/postular']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesion', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cerrar sesion', exact: true })).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.getByText('Configura VITE_API_URL para usar la API.', { exact: true })).toHaveCount(0);
  }

  await page.goto('/bandeja');
  await expect(page.locator('tbody input').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('tbody input').first()).toBeVisible();
  expect(external).toEqual([]);
});
