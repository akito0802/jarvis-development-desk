import { test, expect } from '@playwright/test';

test('affectUI registry progress is read-only and follows saved records', async ({ page }) => {
  await page.goto('/');
  await page.locator('#workspace-navigation').getByRole('button', {name:'AIチーム',exact:true}).click();
  const progress = page.getByRole('progressbar', {name:'AI管制台帳の登録状況'});
  await expect(progress).toHaveAttribute('aria-valuenow','0');
  await expect(page.locator('.jdd-readonly-progress button')).toHaveCount(0);
  await page.getByLabel('部門名',{exact:true}).fill('QA');
  await page.getByRole('button',{name:'部門を登録',exact:true}).click();
  await expect(progress).toHaveAttribute('aria-valuenow','1');
  await page.reload();
  await page.locator('#workspace-navigation').getByRole('button', {name:'AIチーム',exact:true}).click();
  await expect(progress).toHaveAttribute('aria-valuenow','1');
  await page.getByRole('button',{name:'テーマ切替'}).click();
  await expect(progress).toBeVisible();
});

test('affectUI spinner follows actual pending GitHub request, then clears on error', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release=resolve; });
  await page.route('https://api.github.com/repos/octocat/hello-world', async route => {
    await gate;
    await route.fulfill({status:503,contentType:'application/json',body:'{}',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/');
  await page.locator('#workspace-navigation').getByRole('button',{name:'外部連携',exact:true}).click();
  await page.getByLabel('参照するリポジトリURL',{exact:true}).fill('https://github.com/octocat/hello-world');
  await page.getByRole('button',{name:'リポジトリ情報を取得',exact:true}).click();
  try {
    await expect(page.getByText('GitHub読み取り処理中',{exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'リポジトリ情報を取得',exact:true})).toBeDisabled();
  } finally { release(); }
  await expect(page.getByText('GitHub読み取り処理中',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('alert').filter({hasText:'GitHub HTTP 503'})).toBeVisible();
});

test('affectUI progress fits mobile viewport', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'管理室メニュー'}).click();
  await page.locator('#workspace-navigation').getByRole('button',{name:'AIチーム',exact:true}).click();
  await expect(page.getByRole('progressbar',{name:'AI管制台帳の登録状況'})).toBeVisible();
  const box=await page.locator('.jdd-readonly-progress').boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x+box!.width).toBeLessThanOrEqual(391);
});
