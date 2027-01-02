import {test,expect} from '@playwright/test';
test('workspace polish preserves sixteen rooms, grouped navigation and keyboard focus',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/');
 const nav=page.locator('#workspace-navigation'),main=page.locator('#main-content');
 const names=['開発司令室','プロジェクト','公式仕様','設計資料','公式設定会議','開発進捗','実装タスク','品質保証','外部連携','AIチーム','専門管理','分析・報告','制作連携','横断検索','初期計画精査','保存・設定'];
 await expect(nav.getByRole('button')).toHaveCount(16);
 await expect(nav.locator('.jdd-nav-group')).toHaveCount(4);
 for(const name of names){const b=nav.getByRole('button',{name,exact:true});await b.click();await expect(b).toHaveAttribute('aria-current','page');await expect(main.getByRole('heading',{level:1})).toBeVisible();await expect(main).toBeFocused();await expect(main.getByRole('region',{name:'管理室ダッシュボード'})).toBeVisible();}
 await page.setViewportSize({width:390,height:844});
 const menu=page.getByRole('button',{name:'管理室メニュー',exact:true});const theme=page.locator('header').getByRole('button',{name:'テーマ切替',exact:true});
 for(let mode=0;mode<2;mode++){
  for(const name of names){await menu.click();const b=nav.getByRole('button',{name,exact:true});await expect(b).toBeVisible();expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);await b.click();await expect(menu).toHaveAttribute('aria-expanded','false');await expect(main).toBeFocused();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
  await theme.click();
 }
 await menu.click();await nav.getByRole('button',{name:'開発司令室',exact:true}).focus();await page.keyboard.press('Escape');await expect(menu).toBeFocused();
 await page.emulateMedia({reducedMotion:'reduce'});await menu.click();
 expect(await nav.getByRole('button',{name:'開発司令室',exact:true}).evaluate(b=>getComputedStyle(b).transitionDuration)).toBe('0s');
});
