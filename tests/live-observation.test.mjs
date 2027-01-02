import test from 'node:test';
import assert from 'node:assert/strict';
import {observe} from '../scripts/observe-live-projects.mjs';
import {validateLive,freshness} from '../public/tools/chat-bridge/live.mjs';
const sha='a'.repeat(40),at='2027-01-02T05:21:04.000Z';
const response=(x,status=200,headers={})=>new Response(JSON.stringify(x),{status,headers});
test('only allowlisted public GETs and limited public fields are published',async()=>{
 const calls=[];const data=await observe(async(url,opt)=>{
 calls.push(url);assert.equal(opt.method,'GET');assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');assert.equal(opt.body,undefined);assert.equal(opt.headers.Authorization,undefined);
 if(url.endsWith('/commits/main'))return response({sha,privateData:'discard'});
 if(url.includes('/pulls?'))return response([{number:1,head:{sha},draft:false,body:'discard'}]);
 return response({workflow_runs:[{id:2,head_sha:sha,status:'completed',conclusion:'success',updated_at:at,logs:'discard'}]});
 },()=>at);
 assert.equal(calls.length,15);assert.ok(calls.every(x=>x.startsWith('https://api.github.com/repos/akito0802/')));assert.equal(validateLive(data).projects.length,5);assert.ok(!JSON.stringify(data).includes('discard'));assert.equal(freshness(data,Date.parse(at)),'recent');assert.equal(freshness(data,Date.parse(at)+3600001),'stale');assert.equal(freshness(data,Date.parse(at)-300001),'future');
});
test('API failure remains unknown, rate limit prevents extra requests',async()=>{
 let count=0;const data=await observe(async()=>{count++;return response({},429)},()=>at);assert.equal(count,1);assert.ok(validateLive(data).projects.every(p=>p.head===null&&p.pulls===null&&p.runs===null&&p.errors.length===3));
 assert.throws(()=>validateLive({...data,private:'no'}));const x=structuredClone(data);x.projects[0].errors=[];assert.throws(()=>validateLive(x));
});
