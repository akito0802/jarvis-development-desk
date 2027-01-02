import {chromium,webkit,expect} from '@playwright/test';
import {PROJECTS,RAW_URL,validateLedger} from '../public/tools/chat-bridge/bridge.mjs';
import {LIVE_URL,validateLive,freshness} from '../public/tools/chat-bridge/live.mjs';
const url='https://akito0802.github.io/jarvis-development-desk/tools/chat-bridge/index.html';
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.name));page.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push(r.method())});
  const ledgerResponse=page.waitForResponse(r=>r.url()===RAW_URL,{timeout:45000});
  const liveResponse=page.waitForResponse(r=>r.url()===LIVE_URL,{timeout:45000});
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  if(!response?.ok())throw Error('Public bridge HTTP failure');
  const [lr,sr]=await Promise.all([ledgerResponse,liveResponse]);
  if(!lr.ok()||!sr.ok())throw Error('Public JSON retrieval failed');
  const ledger=validateLedger(await lr.json()),live=validateLive(await sr.json());
  if(ledger.revision<4)throw Error('Published ledger revision below 4');
  await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました',{timeout:20000});
  await expect(page.locator('#sourceLine')).toContainText('記録版 '+ledger.revision);
  await expect(page.locator('#liveProjects article')).toHaveCount(5,{timeout:20000});
  for(const name of Object.values(PROJECTS))await expect(page.locator('#liveProjects article strong').filter({hasText:name})).toHaveCount(1);
  await expect(page.locator('#liveStatus')).toContainText(live.observedAt);
  const age=freshness(live);if(age==='future')throw Error('Future observation');
  await page.getByLabel('作品',{exact:true}).selectOption('our-blue-days');
  await page.locator('#request').fill('公開連携確認（送信しないテスト）');
  await page.locator('#generate').click();
  const packet=JSON.parse(await page.locator('#packet').inputValue());
  if(packet.project.id!=='our-blue-days'||packet.sharedRevision!==ledger.revision||packet.liveObservation?.project.id!=='our-blue-days'||packet.liveObservation?.observedAt!==live.observedAt)throw Error('Handoff observation mismatch');
  if(errors.length||writes.length)throw Error('Browser exception or unexpected write request');
  console.log('JDD_PUBLIC_BRIDGE '+JSON.stringify({engine:engine.name(),revision:ledger.revision,records:ledger.records.length,observedAt:live.observedAt,freshness:age,projects:live.projects.length,successfulHeads:live.projects.filter(p=>p.head!==null).length,fieldErrors:live.projects.reduce((n,p)=>n+p.errors.length,0),handoff:true,passed:true}));
 }finally{await browser.close()}
}
