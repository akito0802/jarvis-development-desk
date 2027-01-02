import {test,expect} from '@playwright/test';
test('bridge shows validated automatic observations and marks failures without deleting prior display',async({page})=>{
 const ids=['jarvis-development-desk','yokosuka-walk','our-blue-days','mythos-atlas','band-history-archive'],sha='a'.repeat(40);
 const data={format:'jdd-live-observation',version:1,observedAt:new Date().toISOString(),projects:ids.map(id=>({id,head:sha,pulls:[],runs:[{id:123,sha,status:'completed',conclusion:'success',at:new Date().toISOString()}],errors:[]}))};
 let failed=false;await page.route('**/jdd-live-status/live-status.json',r=>failed?r.abort():r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}}));
 await page.route('**/main/public/tools/chat-bridge/records.json',r=>r.abort());
 await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#liveStatus')).toContainText('取得成功');await expect(page.locator('#liveProjects article')).toHaveCount(5);await expect(page.locator('#liveProjects')).toContainText('CI 123');
 failed=true;await expect(page.locator('#refresh')).toBeEnabled();await page.locator('#refresh').click();await expect(page.locator('#liveStatus')).toContainText('最新取得失敗');await expect(page.locator('#liveProjects article')).toHaveCount(5);
});
