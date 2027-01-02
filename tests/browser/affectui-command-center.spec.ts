import { test, expect } from '@playwright/test';

test('command overview reads persisted operations and keeps widget preferences', async ({page}) => {
 await page.goto('/');
 const overview=page.getByRole('region',{name:'開発状況・変更記録',exact:true});
 await expect(overview.getByRole('region',{name:'現在の開発状況'})).toBeVisible();
 await expect(overview.getByText('保存された操作記録はまだありません。')).toBeVisible();
 await overview.getByRole('button',{name:'実装タスクを確認'}).click();
 await expect(page.locator('main')).toHaveAttribute('data-room','tasks');
 await page.locator('#workspace-navigation').getByRole('button',{name:'プロジェクト',exact:true}).click();
 await page.getByRole('button',{name:'＋ 新規登録',exact:true}).click();
 await page.getByLabel('名称（必須）',{exact:true}).fill('Overview QA');
 await page.getByLabel('ジャンル（必須・読点で複数指定）',{exact:true}).fill('ゲーム');
 await page.getByRole('button',{name:'保存する',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'プロジェクトを保存しました'})).toBeVisible();
 await page.locator('#workspace-navigation').getByRole('button',{name:'開発司令室',exact:true}).click();
 await expect(overview.getByRole('region',{name:'直近の操作記録'})).toContainText('Overview QA');
 await page.reload();
 await expect(overview.getByRole('region',{name:'直近の操作記録'})).toContainText('Overview QA');
 await page.getByText('司令室ウィジェット配置・表示設定',{exact:true}).click();
 await page.getByRole('checkbox',{name:'開発状況・変更記録',exact:true}).uncheck();
 await expect(overview).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('heading',{name:'開発司令室',exact:true})).toBeVisible();
 await expect(overview).toHaveCount(0);
 await page.getByText('司令室ウィジェット配置・表示設定',{exact:true}).click();
 await page.getByRole('checkbox',{name:'開発状況・変更記録',exact:true}).check();
 await expect(overview).toBeVisible();
});

test('command overview fits mobile and works in both themes', async ({page}) => {
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 const overview=page.getByRole('region',{name:'開発状況・変更記録',exact:true});
 await expect(overview.getByRole('region',{name:'現在の開発状況'})).toBeVisible();
 for(let i=0;i<2;i++){
  const box=await overview.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x+box!.width).toBeLessThanOrEqual(391);
  await page.getByRole('button',{name:'テーマ切替'}).click();
 }
 await overview.getByRole('button',{name:'品質記録を確認'}).click();
 await expect(page.locator('main')).toHaveAttribute('data-room','quality');
});
