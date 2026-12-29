import { test, expect } from '@playwright/test';
test('libraries load in mobile WebKit without service credentials', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('PASS');
  await expect(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeVisible();
});
