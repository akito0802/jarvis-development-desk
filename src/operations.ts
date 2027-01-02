import {mergeRecords} from './merge.ts';
import type {Data} from './model.ts';
import {githubEvidenceURL} from './governance.ts';
import type {GitEvidence} from './governance.ts';
import {taskCounts} from './meeting.ts';
import {qualityTotals} from './release.ts';
export type Department={id:string;name:string};
export type Agent={id:string;departmentId:string;name:string;role:string;supervisorId?:string};
export type Mission={id:string;projectId:string;agentId:string;title:string;state:'planned'|'active'|'reported';history:{at:string;state:'planned'|'active'|'reported';note:string}[]};
export type Operations={departments:Department[];agents:Agent[];missions:Mission[]};
const id=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
export const emptyOperations=():Operations=>({departments:[],agents:[],missions:[]});
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('入力が不正');return v.trim()}
function arr(v:unknown){if(!Array.isArray(v)||v.length>1000)throw Error('件数が不正');return v as unknown[]}
function unique(a:string[]){if(new Set(a).size!==a.length)throw Error('ID重複')}
function state(v:unknown):Mission['state']{if(v!=='planned'&&v!=='active'&&v!=='reported')throw Error('状態が不正');return v}
export function validateOperations(raw:unknown,d:Pick<Data,'projects'>):Operations{
 const x=obj(raw),departments=arr(x.departments).map(v=>{const a=obj(v);return {id:str(a.id,100),name:str(a.name,120)}});unique(departments.map(x=>x.id));
 const agents=arr(x.agents).map(v=>{const a=obj(v),departmentId=str(a.departmentId,100);if(!departments.some(x=>x.id===departmentId))throw Error('部門参照が不正');return {id:str(a.id,100),departmentId,name:str(a.name,120),role:str(a.role,500),...(a.supervisorId===undefined?{}:{supervisorId:str(a.supervisorId,100)})}});unique(agents.map(x=>x.id));validateCommandChain(agents);
 const missions=arr(x.missions).map(v=>{const a=obj(v),projectId=str(a.projectId,100),agentId=str(a.agentId,100);if(!d.projects.some(p=>p.id===projectId)||!agents.some(x=>x.id===agentId))throw Error('担当者・作品参照が不正');const history=arr(a.history).map(v=>{const h=obj(v),at=str(h.at,40);if(!Number.isFinite(Date.parse(at)))throw Error('日時が不正');return {at,state:state(h.state),note:str(h.note,2000)}});const current=state(a.state);if(!history.length||history[0].state!=='planned'||history.at(-1)?.state!==current)throw Error('履歴が不正');return {id:str(a.id,100),projectId,agentId,title:str(a.title,200),state:current,history}});unique(missions.map(x=>x.id));return {departments,agents,missions};
}
/** Explicit reporting links only; never infer authority from department or role. */
export function validateCommandChain(agents:Agent[]):void{
 const byId=new Map(agents.map(a=>[a.id,a])),verified=new Set<string>();
 for(const a of agents){const visited=new Set<string>();let next:Agent|undefined=a;
  while(next&&!verified.has(next.id)){if(visited.has(next.id))throw Error('指揮系統の循環参照');visited.add(next.id);
   const parentId:string|undefined=next.supervisorId;if(parentId===undefined)break;next=byId.get(parentId);if(!next)throw Error('指揮担当者の参照が不正');
  }
  for(const key of visited)verified.add(key);
 }
}
export function setAgentSupervisor(d:Data,agentId:string,supervisorId:string|undefined):Data{
 const o=d.operations??emptyOperations();if(!o.agents.some(a=>a.id===agentId))throw Error('担当者なし');
 return set(d,{...o,agents:o.agents.map(a=>{if(a.id!==agentId)return a;const {supervisorId:old,...base}=a;return supervisorId===undefined?base:{...base,supervisorId}})});
}
function set(d:Data,o:Operations):Data{return {...d,operations:validateOperations(o,d)}}
export function addDepartment(d:Data,name:string){const o=d.operations??emptyOperations();return set(d,{...o,departments:[...o.departments,{id:id(),name}]})}
export function addAgent(d:Data,departmentId:string,name:string,role:string){const o=d.operations??emptyOperations();return set(d,{...o,agents:[...o.agents,{id:id(),departmentId,name,role}]})}
export function addMission(d:Data,projectId:string,agentId:string,title:string){const o=d.operations??emptyOperations();if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効な作品が必要');return set(d,{...o,missions:[...o.missions,{id:id(),projectId,agentId,title,state:'planned',history:[{at:now(),state:'planned',note:'登録'}]}]})}
export function updateMission(d:Data,mid:string,next:Mission['state'],note:string){const o=d.operations??emptyOperations();if(!o.missions.some(m=>m.id===mid))throw Error('ミッションなし');return set(d,{...o,missions:o.missions.map(m=>m.id===mid?{...m,state:next,history:[...m.history,{at:now(),state:next,note}]}:m)})}
export function mergeOperations(a:Operations|undefined,b:Operations|undefined,d:Pick<Data,'projects'>){if(!a&&!b)return undefined;const x=a??emptyOperations(),y=b??emptyOperations();function merge<T extends{id:string}>(a:T[],b:T[]){return mergeRecords(a,b,'AI管理記録の競合')}return validateOperations({departments:merge(x.departments,y.departments),agents:merge(x.agents,y.agents),missions:merge(x.missions,y.missions)},d)}
export function repositoryName(raw:string):string{
 const u=new URL(raw.trim());if(u.protocol!=='https:'||u.hostname!=='github.com'||u.port||u.username||u.password||u.search||u.hash)throw Error('GitHubリポジトリURLを指定してください');
 const m=u.pathname.match(/^\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)\/?$/);if(!m)throw Error('リポジトリURL形式が不正');return (m[1]+'/'+m[2].replace(/\.git$/i,'')).toLowerCase();
}
export function evidenceTarget(e:Pick<GitEvidence,'kind'|'url'>){const u=new URL(githubEvidenceURL(e.url,e.kind)),p=u.pathname.split('/').filter(Boolean);const repo=(p[0]+'/'+p[1]).toLowerCase(),key=p.at(-1)!;return {repo,key,path:'/repos/'+repo+(e.kind==='commit'?'/commits/':e.kind==='pr'?'/pulls/':'/actions/runs/')+key}}
export type Observation={at:string;matched:boolean;detail:string;sha?:string;state?:string};
export function compareEvidence(e:Pick<GitEvidence,'kind'|'url'>,raw:unknown,expectedRepo:string):Observation{
 const t=evidenceTarget(e),r=obj(raw);if(t.repo!==expectedRepo.toLowerCase())throw Error('対象リポジトリと証拠URLが不一致');
 let matched=false,detail='',sha:string|undefined;
 if(e.kind==='commit'){matched=typeof r.sha==='string'&&r.sha.toLowerCase()===t.key.toLowerCase();sha=typeof r.sha==='string'?r.sha:undefined;detail='コミットSHA照合'}
 else {const html=typeof r.html_url==='string'?r.html_url:'';let same=false;try{same=evidenceTarget({kind:e.kind,url:html}).repo===t.repo&&evidenceTarget({kind:e.kind,url:html}).key===t.key}catch{}matched=same&&String(e.kind==='pr'?r.number:r.id)===t.key;detail=e.kind==='pr'?'PR状態：'+String(r.state)+' / merged: '+String(r.merged):'Actions状態：'+String(r.status)+' / conclusion: '+String(r.conclusion);if(e.kind==='ci'&&typeof r.head_sha==='string')sha=r.head_sha;if(e.kind==='pr'&&r.head&&typeof r.head==='object'&&typeof (r.head as Record<string,unknown>).sha==='string')sha=String((r.head as Record<string,unknown>).sha)}
 return {at:now(),matched,detail,...(sha?{sha}:{})};
}
export async function githubRead(path:string,fetcher:typeof fetch=fetch):Promise<unknown>{
 if(!/^\/repos\/[a-z0-9-]+\/[a-z0-9_.-]+(?:\/(?:commits\/[a-fA-F0-9]{40}|pulls\/[1-9][0-9]*|actions\/runs\/[1-9][0-9]*))?$/.test(path))throw Error('読み取り対象が不正');
 const res=await fetcher('https://api.github.com'+path,{method:'GET',headers:{Accept:'application/vnd.github+json'},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('GitHub HTTP '+res.status+'（公開範囲・レート制限・通信状態を確認）');return res.json();
}
export function repositorySummary(raw:unknown,expected:string){const x=obj(raw);if(typeof x.full_name!=='string'||x.full_name.toLowerCase()!==expected.toLowerCase())throw Error('取得リポジトリ不一致');return {name:x.full_name,branch:str(x.default_branch,200),private:x.private===true,updated:typeof x.updated_at==='string'?x.updated_at:'未確認',at:now()}}
export function analysisMetrics(d:Data){const tasks=taskCounts(d),qa=qualityTotals(d),decisions=(d.meetings??[]).flatMap(m=>m.topics).filter(t=>t.decisions.length).length;return {projects:d.projects.filter(p=>!p.deleted&&!p.archived).length,decisions,tasks,qa,docs:d.governance?.documents.length??0,agents:d.operations?.agents.length??0,missions:d.operations?.missions.length??0}}
