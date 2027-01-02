import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const raw='https://raw.githubusercontent.com/akito0802/jarvis-development-desk/main/public/tools/chat-bridge/records.json';
const fixture=async()=>JSON.parse(await readFile(new URL('../../public/tools/chat-bridge/records.json',import.meta.url),'utf8'));
const respond=(route:any,data:unknown)=>route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify(data)});
test('chat bridge reads shared version and keeps the handoff local',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const ledger=await fixture();ledger.revision++;
 const outbound:string[]=[];page.on('request',r=>{if(r.method()!=='GET')outbound.push(r.method()+' '+r.url())});
 await page.route(raw,route=>respond(route,ledger));
 await page.goto('/tools/chat-bridge/index.html');
 await expect(page.getByRole('heading',{name:'チャット連携'})).toBeVisible();
 await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');
 await expect(page.locator('#sourceLine')).toContainText('記録版 '+ledger.revision);
 await page.getByLabel('作品',{exact:true}).selectOption('our-blue-days');
 await expect(page.locator('#records')).toContainText('キャラクター021');
 await page.getByLabel('今回の開発指示（2500文字以内）').fill('既存機能の検証を続ける');
 await page.getByRole('button',{name:'引継ぎ文を生成'}).click();
 const data=JSON.parse(await page.locator('#packet').inputValue());
 expect(data.project.id).toBe('our-blue-days');expect(data.sharedRevision).toBe(ledger.revision);
 expect(data.evidence.every((r:any)=>r.projectId==='our-blue-days')).toBe(true);
 expect(data.request).toBe('既存機能の検証を続ける');expect(outbound).toEqual([]);
 await page.getByLabel('作品',{exact:true}).selectOption('mythos-atlas');
 await expect(page.locator('#packet')).toHaveValue('');await expect(page.locator('#copy')).toBeDisabled();
 expect(errors).toEqual([]);
});
test('chat bridge retains validated records during corruption or failed refresh',async({page})=>{
 const ledger=await fixture();ledger.revision++;
 let mode='ok';await page.route(raw,route=>mode==='ok'?respond(route,ledger):mode==='corrupt'?respond(route,{...ledger,records:[{source:'javascript:alert(1)'}]}):route.abort());
 await page.goto('/tools/chat-bridge/index.html');
 await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');
 mode='corrupt';await page.getByRole('button',{name:'最新共有記録を取得'}).click();
 await expect(page.locator('#status')).toContainText('最新取得に失敗');
 await expect(page.locator('#sourceLine')).toContainText('記録版 '+ledger.revision);
 mode='offline';await page.reload();
 await expect(page.locator('#status')).toContainText('最新取得に失敗');
 await expect(page.locator('#sourceLine')).toContainText('記録版 '+(ledger.revision-1));
 await expect(page.getByLabel('作品',{exact:true})).toBeEnabled();
});
test('external integration room exposes the bridge without breaking navigation',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();
 await page.locator('aside').getByRole('button',{name:/外部連携/}).click();
 await expect(page.getByRole('link',{name:'チャット連携を開く',exact:true})).toHaveAttribute('href','./tools/chat-bridge/index.html');
});

test('shared ledger validates identity, public evidence and revision conflicts',async()=>{
 const {validateLedger,compareRevision,createHandoff}=await import('../../public/tools/chat-bridge/bridge.mjs');
 const data=await fixture();expect(validateLedger(data).projects).toHaveLength(5);
 const make=(f:(x:any)=>void)=>{const c=structuredClone(data);f(c);return c};
 for(const mutation of [(x:any)=>x.projects.pop(),(x:any)=>x.projects[1]=x.projects[0],(x:any)=>x.records[0].source='javascript:alert(1)',(x:any)=>x.records[0].source=x.records[1].source,(x:any)=>x.records.push(x.records[0]),(x:any)=>x.updatedAt='2026-02-31T00:00:00Z',(x:any)=>x.rawChat='private']){
  expect(()=>validateLedger(make(mutation))).toThrow();
 }
 expect(()=>compareRevision(make(x=>x.revision++),data)).toThrow();
 expect(()=>compareRevision(data,make(x=>x.records[0].summary='changed'))).toThrow();
 expect(compareRevision(data,make(x=>x.revision++)).revision).toBe(data.revision+1);
 expect(()=>createHandoff(data,'our-blue-days','x'.repeat(2501))).toThrow();
 const before=JSON.stringify(data);expect(createHandoff(data,'our-blue-days','確認').evidence.every((r:any)=>r.projectId==='our-blue-days')).toBe(true);expect(JSON.stringify(data)).toBe(before);
});


test('bridge distinguishes bundled data and failed retrieval and invalidates generated handoff',async({page})=>{
 const ledger=await fixture();ledger.revision++;let mode='ok';await page.route(raw,route=>mode==='ok'?respond(route,ledger):mode==='conflict'?respond(route,{...ledger,records:ledger.records.map((r:any,i:number)=>i===0?{...r,summary:'conflicting same revision'}:r)}):route.abort());
 await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await expect(page.locator('#fetchTimes')).not.toContainText('この画面では未取得');
 await page.locator('#request').fill('確認を続ける');await page.locator('#generate').click();await expect(page.locator('#copy')).toBeEnabled();mode='conflict';await page.locator('#refresh').click();await expect(page.locator('#status')).toContainText('最新取得に失敗');await expect(page.locator('#copy')).toBeDisabled();await expect(page.locator('#packet')).toHaveValue('');await expect(page.locator('#request')).toHaveValue('確認を続ける');await expect(page.locator('#sourceLine')).toContainText('最終成功記録');
 mode='ok';await page.locator('#refresh').click();await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await page.locator('#generate').click();await expect(page.locator('#copy')).toBeEnabled();
 mode='offline';await page.reload();await expect(page.locator('#status')).toContainText('最新取得に失敗');await expect(page.locator('#sourceLine')).toContainText('配信同梱記録');await expect(page.locator('#fetchTimes')).toContainText('この画面では未取得');
});
test('bridge handoff selects latest twenty observed records regardless of input ordering',async()=>{
 const {createHandoff,projectRecords,validateLedger}=await import('../../public/tools/chat-bridge/bridge.mjs');const ledger=await fixture(),first=ledger.records[0];ledger.updatedAt='2027-02-01T00:00:00Z';ledger.records=Array.from({length:25},(_,i)=>({...first,id:'ordered-'+String(i).padStart(2,'0'),observedAt:'2027-01-'+String(i+1).padStart(2,'0')+'T00:00:00Z'})).reverse();const before=JSON.stringify(ledger);
 expect(projectRecords(ledger,first.projectId)[0].id).toBe('ordered-00');const packet=createHandoff(ledger,first.projectId,'検証');expect(packet.evidence).toHaveLength(20);expect(packet.evidence[0].id).toBe('ordered-05');expect(packet.evidence[19].id).toBe('ordered-24');expect(JSON.stringify(ledger)).toBe(before);expect(()=>validateLedger({...ledger,unexpected:true})).toThrow();
});


test('handoff includes retrieval provenance and cannot be generated during refresh',async({page})=>{
 const ledger=await fixture();let mode='ok',release:()=>void=()=>{};let pending:Promise<void>=Promise.resolve();
 await page.route(raw,async route=>{if(mode==='hold')await pending;if(mode==='offline')return route.abort();return respond(route,ledger)});
 await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await page.locator('#request').fill('検証');await page.locator('#generate').click();let packet=JSON.parse(await page.locator('#packet').inputValue());expect(packet.retrieval.source).toBe('github');expect(packet.retrieval.succeededAt).toBeTruthy();
 mode='hold';pending=new Promise<void>(resolve=>{release=resolve});await page.locator('#refresh').click();await expect(page.locator('#generate')).toBeDisabled();await expect(page.locator('#copy')).toBeDisabled();mode='offline';release();await expect(page.locator('#status')).toContainText('最新取得に失敗');await page.locator('#generate').click();packet=JSON.parse(await page.locator('#packet').inputValue());expect(packet.retrieval.source).toBe('cached');expect(packet.retrieval.succeededAt).toBeTruthy();
 await page.reload();await expect(page.locator('#status')).toContainText('最新取得に失敗');await page.locator('#request').fill('検証');await page.locator('#generate').click();packet=JSON.parse(await page.locator('#packet').inputValue());expect(packet.retrieval.source).toBe('bundled');expect(packet.retrieval.succeededAt).toBeNull();
});
test('handoff retrieval context is optional and validated',async()=>{
 const {createHandoff}=await import('../../public/tools/chat-bridge/bridge.mjs');const data=await fixture(),stamp='2027-01-01T00:00:00.000Z';
 expect(createHandoff(data,'our-blue-days','確認').retrieval).toBeUndefined();
 expect(createHandoff(data,'our-blue-days','確認',{source:'github',attemptedAt:stamp,succeededAt:stamp}).retrieval.source).toBe('github');
 expect(()=>createHandoff(data,'our-blue-days','確認',{source:'bundled',attemptedAt:stamp,succeededAt:stamp})).toThrow();
 expect(()=>createHandoff(data,'our-blue-days','確認',{source:'github',attemptedAt:stamp,succeededAt:null})).toThrow();
});


test('bridge filters development evidence without narrowing handoff evidence',async({page})=>{
 const ledger=await fixture();await page.route(raw,route=>respond(route,ledger));await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await page.getByLabel('作品',{exact:true}).selectOption('jarvis-development-desk');const total=ledger.records.filter((r:any)=>r.projectId==='jarvis-development-desk').length;
 await page.getByLabel('記録の種類').selectOption('test');await page.getByLabel('記録の状態').selectOption('test-pass-reported');await page.getByLabel('開発記録検索').fill('ＣＩ #239');await expect(page.locator('#recordCount')).toHaveText('表示 1 / '+total+'件');await expect(page.locator('#records')).toContainText('Foundation CI #239');await page.getByLabel('今回の開発指示（2500文字以内）').fill('確認');await page.locator('#generate').click();const packet=JSON.parse(await page.locator('#packet').inputValue());expect(packet.evidence).toHaveLength(total);await page.getByLabel('開発記録検索').fill('nothing matches');await expect(page.locator('#records')).toContainText('条件に一致する記録なし');await expect(page.locator('#recordCount')).toHaveText('表示 0 / '+total+'件');
});


test('new ledger revision rejects missing or rewritten history and stale project observations',async()=>{
 const {compareRevision}=await import('../../public/tools/chat-bridge/bridge.mjs');const base=await fixture();const next=()=>({...structuredClone(base),revision:base.revision+1});
 const missing=next();missing.records.pop();expect(()=>compareRevision(base,missing)).toThrow(/既存開発記録/);
 const changed=next();changed.records[0].summary='rewritten';expect(()=>compareRevision(base,changed)).toThrow(/既存開発記録/);
 const stale=next();stale.projects[0].observedAt='2020-01-01T00:00:00Z';expect(()=>compareRevision(base,stale)).toThrow(/作品観測日時/);
 const conflict=next();conflict.projects[0].headSha='a'.repeat(40);expect(()=>compareRevision(base,conflict)).toThrow(/SHA競合/);
 const valid=next();valid.records.push({...valid.records[0],id:'new-observation'});valid.projects[0].observedAt=valid.updatedAt=new Date(Date.parse(base.updatedAt)+1000).toISOString().replace('.000Z','Z');valid.projects[0].headSha='b'.repeat(40);expect(compareRevision(base,valid).records).toHaveLength(base.records.length+1);
});
test('bridge keeps last accepted ledger when a newer revision loses history',async({page})=>{
 const original=await fixture(),next=structuredClone(original);next.revision++;let corrupt=false;await page.route(raw,route=>respond(route,corrupt?{...next,revision:next.revision+1,records:next.records.slice(1)}:next));await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await page.locator('#request').fill('検証を継続');await page.locator('#generate').click();await expect(page.locator('#copy')).toBeEnabled();corrupt=true;await page.locator('#refresh').click();await expect(page.locator('#status')).toContainText('最新取得に失敗');await expect(page.locator('#sourceLine')).toContainText('記録版 '+next.revision);await expect(page.locator('#request')).toHaveValue('検証を継続');await expect(page.locator('#copy')).toBeDisabled();
});


test('filtered public evidence download excludes search text and private request',async({page})=>{
 const ledger=await fixture();await page.route(raw,route=>respond(route,ledger));await page.goto('/tools/chat-bridge/index.html');await expect(page.locator('#status')).toHaveText('GitHub共有記録を取得しました');await page.getByLabel('作品',{exact:true}).selectOption('jarvis-development-desk');await page.getByLabel('記録の種類').selectOption('test');await page.getByLabel('開発記録検索').fill('ＣＩ #243');await page.locator('#request').fill('DO-NOT-EXPORT-REQUEST');const download=page.waitForEvent('download');await page.getByRole('button',{name:'表示記録をJSON出力'}).click();const file=await download;expect(file.suggestedFilename()).toBe('JDD-evidence-jarvis-development-desk-r'+ledger.revision+'.json');const rawJson=await readFile((await file.path())!,'utf8'),data=JSON.parse(rawJson);expect(data.format).toBe('jdd-public-evidence-export');expect(data.sharedRevision).toBe(ledger.revision);expect(data.scope.matched).toBe(1);expect(data.scope.queryApplied).toBe(true);expect(data.records[0].id).toBe('jdd-20261231-ci243');expect(rawJson).not.toContain('DO-NOT-EXPORT-REQUEST');expect(rawJson).not.toContain('ＣＩ #243');expect(data.retrieval.source).toBe('github');await expect(page.locator('#request')).toHaveValue('DO-NOT-EXPORT-REQUEST');
});
