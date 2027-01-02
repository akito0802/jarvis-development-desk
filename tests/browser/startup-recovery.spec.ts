import {test,expect} from '@playwright/test';
test('startup fallback remains visible if application modules cannot load',async({page})=>{
 await page.route('**/*.js',route=>route.abort());
 await page.goto('/');
 const fallback=page.locator('#jdd-boot-fallback');
 await expect(fallback).toBeVisible();await expect(fallback.getByRole('heading')).toHaveText('JARVIS DEVELOPMENT DESK');
 await expect(fallback.getByRole('link',{name:'再読み込み'})).toBeVisible();await expect(fallback).toContainText('保存データを削除する必要はありません');
});
test('successful boot replaces static fallback and opens actual workspace',async({page})=>{
 await page.goto('/');await expect(page.locator('#main-content h1')).toHaveText('開発司令室');await expect(page.locator('#jdd-boot-fallback')).toHaveCount(0);
 await expect(page.locator('.startup')).toHaveCount(0);await expect(page.locator('#workspace-navigation button')).toHaveCount(16);
});
