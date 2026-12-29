import {test,expect} from '@playwright/test';
test('project progress shows separately recorded technology adoption',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();
 await page.getByLabel('名称（必須）').fill('YOKOSUKA WALK');
 await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム');
 await page.getByRole('button',{name:'保存する',exact:true}).click();
 await expect(page.getByRole('button',{name:'保存する',exact:true})).toHaveCount(0);
 await page.evaluate(()=>localStorage.setItem('jarvis-tech-registry-v1',JSON.stringify({[JSON.stringify(['YOKOSUKA WALK','three'])]:'adopted'})));
 const menu=page.getByRole('button',{name:'管理室メニュー'});
 if(await menu.isVisible())await menu.click();
 await page.locator('#workspace-navigation').getByRole('button',{name:'分析・報告',exact:true}).click();
 await page.getByLabel('進捗対象プロジェクト').selectOption({label:'YOKOSUKA WALK'});
 await expect(page.getByRole('progressbar',{name:'技術採用率'})).toHaveAttribute('value','1');
 await expect(page.getByText('採用 1/10 ／ 試験中 0 ／ 候補 8 ／ 保留 1',{exact:true})).toBeVisible();
 await expect(page.getByText('作品の実装報告率：0/0（対象なし）',{exact:true})).toBeVisible();
});
