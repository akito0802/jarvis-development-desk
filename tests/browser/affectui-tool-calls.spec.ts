import {test,expect} from '@playwright/test';

test('actual tool call history measures requests, redacts raw payload and clears on reload',async({page})=>{
 let release!:()=>void;
 const gate=new Promise<void>(r=>{release=r});
 let requests=0;
 await page.route('https://api.github.com/repos/octocat/hello-world',async route=>{
  requests++;
  if(requests===1){await gate;await route.fulfill({json:{full_name:'octocat/hello-world',default_branch:'main',private:false,unused_secret:'DO_NOT_RECORD'},headers:{'access-control-allow-origin':'*'}})}
  else await route.fulfill({status:503,json:{message:'unavailable'},headers:{'access-control-allow-origin':'*'}});
 });
 await page.goto('/');
 await page.locator('#workspace-navigation').getByRole('button',{name:'外部連携',exact:true}).click();
 const history=page.getByRole('region',{name:'ツール実行履歴'});
 const input=page.getByLabel('参照するリポジトリURL',{exact:true});
 const fetchButton=page.getByRole('button',{name:'リポジトリ情報を取得',exact:true});
 await expect(history.getByText('表示対象のツール実行履歴はありません。')).toBeVisible();
 await input.fill('https://github.com/octocat/hello-world');
 await fetchButton.click();
 try{
  await expect(history.locator('[data-status="running"]')).toHaveCount(1);
  await expect(history.getByRole('button',{name:'ツール履歴を消去'})).toBeDisabled();
  await expect(fetchButton).toBeDisabled();
 }finally{release()}
 await expect(history.locator('[data-status="success"]')).toHaveCount(1);
 await history.locator('.ui-tclc__head').click();
 await expect(history.locator('.ui-tclc__code').first()).toContainText('/repos/octocat/hello-world');
 await expect(history.locator('.ui-tclc__code').last()).toContainText('main');
 await expect(history).not.toContainText('DO_NOT_RECORD');
 await expect(history.getByText(/処理成功.*[0-9]+ ms/)).toBeVisible();
 await fetchButton.click();
 await expect(history.locator('[data-status="error"]')).toHaveCount(1);
 await expect(history.getByText(/処理失敗.*[0-9]+ ms/)).toBeVisible();
 await expect(history.locator('.ui-tclc__error-text')).toContainText('GitHub HTTP 503');
 await history.getByLabel('履歴の状態').selectOption('error');
 await expect(history.locator('[data-status="success"]')).toHaveCount(0);
 await expect(history.locator('[data-status="error"]')).toHaveCount(1);
 await history.getByLabel('履歴の状態').selectOption('');
 await history.getByRole('button',{name:'ツール履歴を消去'}).click();
 await expect(history.getByText('表示対象のツール実行履歴はありません。')).toBeVisible();
 await fetchButton.click();
 await expect(history.locator('[data-status="error"]')).toHaveCount(1);
 await page.reload();
 await page.locator('#workspace-navigation').getByRole('button',{name:'外部連携',exact:true}).click();
 await expect(history.getByText('表示対象のツール実行履歴はありません。')).toBeVisible();
});

test('invalid URL does not create a fictional tool call; mobile history fits',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 await page.getByRole('button',{name:'管理室メニュー'}).click();
 await page.locator('#workspace-navigation').getByRole('button',{name:'外部連携',exact:true}).click();
 const history=page.getByRole('region',{name:'ツール実行履歴'});
 await page.getByLabel('参照するリポジトリURL',{exact:true}).fill('https://example.com/repo');
 await page.getByRole('button',{name:'リポジトリ情報を取得',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'GitHubリポジトリURLを指定してください'})).toBeVisible();
 await expect(history.locator('.ui-tclc')).toHaveCount(0);
 const box=await history.boundingBox();expect(box).not.toBeNull();expect(box!.x+box!.width).toBeLessThanOrEqual(391);
 await page.getByRole('button',{name:'テーマ切替'}).click();
 await expect(history).toBeVisible();
});
