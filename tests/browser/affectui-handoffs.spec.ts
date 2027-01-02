import {test,expect} from '@playwright/test';
test('mission handoff is persisted, returned and accepted explicitly',async({page})=>{
 await page.goto('/');
 await page.locator('#workspace-navigation').getByRole('button',{name:'プロジェクト',exact:true}).click();
 await page.getByRole('button',{name:'＋ 新規登録',exact:true}).click();
 await page.getByLabel('名称（必須）',{exact:true}).fill('Handoff QA');
 await page.getByLabel('ジャンル（必須・読点で複数指定）',{exact:true}).fill('ゲーム');
 await page.getByRole('button',{name:'保存する',exact:true}).click();
 await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();
 await page.locator('#workspace-navigation').getByRole('button',{name:'AIチーム',exact:true}).click();
 await page.getByLabel('部門名',{exact:true}).fill('Engineering');await page.getByRole('button',{name:'部門を登録',exact:true}).click();
 await expect(page.getByText('部門を登録しました',{exact:true})).toBeVisible();
 await page.getByLabel('担当部門',{exact:true}).selectOption({label:'Engineering'});
 for(const name of ['Alpha','Beta']){
 await page.getByLabel('担当者名',{exact:true}).fill(name);await page.getByLabel('役割',{exact:true}).fill('QA');await page.getByRole('button',{name:'担当者を登録',exact:true}).click();await expect(page.getByText('担当者を登録しました',{exact:true})).toBeVisible();
 }
 await page.getByLabel('ミッション対象作品',{exact:true}).selectOption({label:'Handoff QA'});
 await page.getByLabel('ミッション担当者',{exact:true}).selectOption({label:'Alpha'});
 await page.getByLabel('ミッション名',{exact:true}).fill('Transfer QA');await page.getByRole('button',{name:'ミッションを登録',exact:true}).click();
 await expect(page.getByText('ミッションを登録しました',{exact:true})).toBeVisible();
 const panel=page.getByRole('region',{name:'引き継ぎ管理 Transfer QA'});await expect(panel).toBeVisible();
 async function offer(){await panel.getByLabel('引き継ぎ先',{exact:true}).selectOption({label:'Beta / QA'});for(const l of ['引き継ぎ実装報告','引き継ぎ残存課題','引き継ぎ試験結果（申告）','引き継ぎ次期開発指示'])await panel.getByLabel(l,{exact:true}).fill('未確認');page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'引き継ぎを登録',exact:true}).click();await expect(panel.getByText('回答待ち',{exact:true})).toBeVisible();await expect(panel.getByRole('button',{name:'引き継ぎを登録',exact:true})).toBeDisabled()}
 await offer();await expect(panel.getByRole('button',{name:'引き継ぎを登録',exact:true})).toBeDisabled();
 await panel.getByLabel('引き継ぎ回答理由').fill('Need evidence');page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'差し戻し',exact:true}).click();await expect(panel.getByText('差し戻し',{exact:true})).toBeVisible();await expect(panel.getByLabel('引き継ぎ先',{exact:true})).toBeEnabled();
 await offer();await panel.getByLabel('引き継ぎ回答理由').fill('Confirmed');page.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'受領して担当変更'}).click();await expect(panel.getByText('受領済み',{exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'ChatGPT用引き継ぎ文を生成'}).first().click();await expect(panel.getByLabel('ChatGPT用引き継ぎ文（確認・コピー用）')).toHaveValue(/次期指示：未確認/);
 await page.reload();await page.locator('#workspace-navigation').getByRole('button',{name:'AIチーム',exact:true}).click();await expect(panel.getByText('受領済み',{exact:true})).toBeVisible();await expect(page.locator('article[id^="jdd-mission-"]').first()).toContainText('Handoff QA / Beta');
 await page.setViewportSize({width:390,height:844});const box=await panel.boundingBox();expect(box).not.toBeNull();expect(box!.x+box!.width).toBeLessThanOrEqual(391);
});
