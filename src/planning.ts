import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {mergeRecords} from './merge.ts';
const officialIds=new Set(specs.map(s=>s.id));
export type SpecEdge={id:string;from:string;to:string};
export type Milestone={id:string;projectId:string;title:string;due:string;status:'planned'|'active'|'done';specIds:string[]};
export type Planning={edges:SpecEdge[];milestones:Milestone[]};
const obj=(x:unknown)=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('計画データ形式不正');return x as Record<string,unknown>};
const str=(x:unknown,max:number)=>{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('計画入力不正');return x.trim()};
const list=(x:unknown,max:number)=>{if(!Array.isArray(x)||x.length>max)throw Error('計画件数上限');return x as unknown[]};
export function validatePlanning(input:unknown,projects:readonly {id:string}[]):Planning{
 const raw=obj(input),projectIds=new Set(projects.map(p=>p.id)),seen=new Set<string>(),degree=new Map<string,number>(),out=new Map<string,string[]>();
 const edges=list(raw.edges,20000).map(v=>{const x=obj(v),from=str(x.from,30),to=str(x.to,30),id=from+':'+to;if(x.id!==id||!officialIds.has(from)||!officialIds.has(to)||from===to||seen.has(id))throw Error('仕様依存ID・重複・自己参照不正');seen.add(id);degree.set(from,(degree.get(from)??0)+1);if(!degree.has(to))degree.set(to,0);const targets=out.get(to)??[];targets.push(from);out.set(to,targets);return {id,from,to}});
 const queue=[...degree].filter(([,n])=>n===0).map(([id])=>id);let visited=0;
 for(let i=0;i<queue.length;i++){const id=queue[i];visited++;for(const next of out.get(id)??[]){const n=degree.get(next)!-1;degree.set(next,n);if(n===0)queue.push(next)}}
 if(visited!==degree.size)throw Error('仕様依存の循環を検出しました');
 const milestoneIds=new Set<string>();
 const milestones=list(raw.milestones,10000).map(v=>{const x=obj(v),id=str(x.id,100),projectId=str(x.projectId,100),title=str(x.title,200),due=str(x.due,10),status=x.status;
 if(milestoneIds.has(id)||!projectIds.has(projectId)||!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due||(status!=='planned'&&status!=='active'&&status!=='done'))throw Error('マイルストーン参照・日付・状態不正');milestoneIds.add(id);
 const specIds=list(x.specIds,2950).map(v=>str(v,30));if(new Set(specIds).size!==specIds.length||specIds.some(id=>!officialIds.has(id)))throw Error('マイルストーン仕様ID不正');
 return {id,projectId,title,due,status,specIds} as Milestone});
 return {edges,milestones};
}
export const emptyPlanning=():Planning=>({edges:[],milestones:[]});
function set(d:Data,p:Planning):Data{return {...d,planning:validatePlanning(p,d.projects)}}
export function addSpecEdge(d:Data,from:string,to:string){const p=d.planning??emptyPlanning();return set(d,{...p,edges:[...p.edges,{id:from+':'+to,from,to}]})}
export function removeSpecEdge(d:Data,id:string){const p=d.planning??emptyPlanning();if(!p.edges.some(e=>e.id===id))throw Error('仕様依存なし');return set(d,{...p,edges:p.edges.filter(e=>e.id!==id)})}
export function addMilestone(d:Data,projectId:string,title:string,due:string,specIds:string[]){const p=d.planning??emptyPlanning();return set(d,{...p,milestones:[...p.milestones,{id:crypto.randomUUID(),projectId,title,due,specIds,status:'planned'}]})}
export function setMilestoneStatus(d:Data,id:string,status:Milestone['status']){const p=d.planning??emptyPlanning();if(!p.milestones.some(m=>m.id===id))throw Error('マイルストーンなし');return set(d,{...p,milestones:p.milestones.map(m=>m.id===id?{...m,status}:m)})}
export function mergePlanning(a:Planning|undefined,b:Planning|undefined,projects:Data['projects']){
 if(!a&&!b)return undefined;
 return validatePlanning({edges:mergeRecords(a?.edges??[],b?.edges??[],'仕様依存競合'),milestones:mergeRecords(a?.milestones??[],b?.milestones??[],'マイルストーン競合')},projects)
}
export function graphNeighbors(p:Planning,id:string){return {requires:p.edges.filter(e=>e.from===id),requiredBy:p.edges.filter(e=>e.to===id)}}
