import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspectPublicLedger,PAGES_LEDGER} from '../scripts/verify-public-ledger.mjs';
import {RAW_URL} from '../public/tools/chat-bridge/bridge.mjs';
const fixture=JSON.parse(await readFile(new URL('../public/tools/chat-bridge/records.json',import.meta.url),'utf8'));
const response=data=>new Response(JSON.stringify(data),{status:200});
test('public ledger audit requires exact content at both endpoints and sends no application data',async()=>{
 const calls=[];const result=await inspectPublicLedger(fixture,async(url,options)=>{calls.push(url);assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.equal(options.body,undefined);return response(fixture)});
 assert.deepEqual(calls.sort(),[PAGES_LEDGER,RAW_URL].sort());assert.equal(result.passed,true);assert.equal(result.pages.revision,fixture.revision);
});
test('same revision with changed content or newer raw main is not a match',async()=>{
 const changed=structuredClone(fixture);changed.records[0].summary='different';
 const r=await inspectPublicLedger(fixture,async url=>response(url===PAGES_LEDGER?changed:{...fixture,revision:fixture.revision+1}));
 assert.equal(r.passed,false);assert.equal(r.pages.status,'mismatch');assert.equal(r.github.status,'mismatch');
});
test('HTTP, malformed records and inaccessible endpoint never count as match',async()=>{
 const r=await inspectPublicLedger(fixture,async url=>url===PAGES_LEDGER?new Response('',{status:404}):response({revision:fixture.revision}));
 assert.equal(r.passed,false);assert.equal(r.pages.status,'unavailable');assert.match(r.pages.reason,/404/);assert.equal(r.github.status,'unavailable');
});


test('audit records normalized digests and distinguishes older newer and same-version content',async()=>{
 const reordered=Object.fromEntries(Object.entries(fixture).reverse());
 const same=await inspectPublicLedger(fixture,async()=>response(reordered));
 assert.equal(same.passed,true);assert.match(same.expectedSha256,/^[a-f0-9]{64}$/);assert.equal(same.pages.sha256,same.expectedSha256);assert.equal(same.pages.reason,null);
 const changed=structuredClone(fixture);changed.records[0].summary='different';
 const mismatch=await inspectPublicLedger(fixture,async url=>response(url===PAGES_LEDGER?changed:{...fixture,revision:fixture.revision+1}));
 assert.equal(mismatch.pages.reason,'same-revision-content-mismatch');assert.notEqual(mismatch.pages.sha256,mismatch.expectedSha256);assert.equal(mismatch.github.reason,'newer-revision');
 const older=await inspectPublicLedger({...fixture,revision:fixture.revision+1},async()=>response(fixture));assert.equal(older.pages.reason,'older-revision');assert.equal(older.passed,false);
});
