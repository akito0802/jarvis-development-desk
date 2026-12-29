import {test,expect} from '@playwright/test';
test('published registry route works and returns to desk',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await expect(page).toHaveTitle(/JARVIS DEVELOPMENT DESK/);
 const link=await page.evaluate(async()=>{const response=await fetch('./tools/technology-registry/index.html');return response.ok&&(await response.text()).includes('開発技術管理台帳')});
 expect(link).toBe(true);
 await page.goto('/tools/technology-registry/index.html');
 await expect(page.getByRole('heading',{name:'開発技術管理台帳'})).toBeVisible();
 await expect(page.locator('#list article')).toHaveCount(10);
 await page.getByLabel('Three.jsの状態').selectOption('trial');
 await page.reload();
 await expect(page.getByLabel('Three.jsの状態')).toHaveValue('trial');
 await page.goto('/');
 await expect(page).toHaveTitle(/JARVIS DEVELOPMENT DESK/);
 expect(errors).toEqual([]);
});
