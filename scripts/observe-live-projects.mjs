import {writeFile} from 'node:fs/promises';
import {PROJECTS} from '../public/tools/chat-bridge/bridge.mjs';
const owner='akito0802';
const sha=x=>{if(typeof x!=='string'||!/^[a-f0-9]{40}$/.test(x))throw Error('invalid SHA');return x};
const integer=x=>{if(!Number.isSafeInteger(x)||x<1)throw Error('invalid number');return x};
const stamp=x=>{if(typeof x!=='string'||!Number.isFinite(Date.parse(x)))throw Error('invalid timestamp');return new Date(x).toISOString()};
const status=x=>{if(typeof x!=='string'||!/^[a-z_]{1,40}$/.test(x))throw Error('invalid status');return x};
export async function observe(fetcher=fetch,now=()=>new Date().toISOString()){
 let stopped=false;
 async function get(id,path){
  if(stopped)throw Error('rate-limited');
  const response=await fetcher('https://api.github.com/repos/'+owner+'/'+id+path,{method:'GET',credentials:'omit',redirect:'error',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(12000)});
  if(response.status===429||response.status===403&&response.headers.get('x-ratelimit-remaining')==='0')stopped=true;
  if(!response.ok)throw Error('HTTP '+response.status);
  if(response.headers.get('x-ratelimit-remaining')==='0')stopped=true;
  const raw=await response.text();if(raw.length>2000000)throw Error('response limit');return JSON.parse(raw);
 }
 const projects=[];
 for(const id of Object.keys(PROJECTS)){
  const row={id,head:null,pulls:null,runs:null,errors:[]};
  async function part(key,work){try{row[key]=await work()}catch{row.errors.push(key)}}
  await part('head',async()=>sha((await get(id,'/commits/main')).sha));
  await part('pulls',async()=>{const data=await get(id,'/pulls?state=open&per_page=10');if(!Array.isArray(data)||data.length>10)throw Error('invalid pulls');return data.map(p=>({number:integer(p.number),sha:sha(p.head.sha),draft:p.draft===true}))});
  await part('runs',async()=>{const data=(await get(id,'/actions/runs?per_page=10')).workflow_runs;if(!Array.isArray(data)||data.length>10)throw Error('invalid runs');return data.map(r=>({id:integer(r.id),sha:sha(r.head_sha),status:status(r.status),conclusion:r.conclusion==null?null:status(r.conclusion),at:stamp(r.updated_at)}))});
  projects.push(row);
 }
 return {format:'jdd-live-observation',version:1,observedAt:now(),projects};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){const data=await observe();if(data.projects.every(p=>p.head===null))throw Error('No main head observed; retain previous snapshot');await writeFile(process.argv[2],JSON.stringify(data,null,2)+'\n')}
