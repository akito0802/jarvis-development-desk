import { test, expect } from '@playwright/test';
test('libraries load in mobile WebKit without service credentials', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('PASS');
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
});

test('smoke page sends no external network requests', async ({ page }) => {
  const external = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:4173') {
      external.push(url.origin);
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('PASS');
  expect(external).toEqual([]);
});
