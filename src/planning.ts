import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {mergeRecords} from './merge.ts';
const officialIds=new Set(specs.map(s=>s.id));
export type SpecEdge={id:string;from:string;to:string};
export type MilestoneChange={at:string;action:'edit'|'status'|'delete';title:string;due:string;status:'planned'|'active'|'done';start?:string;releaseId?:string;specIds:string[]};
export type Milestone={id:string;projectId:string;title:string;due:string;status:'planned'|'active'|'done';specIds:string[];start?:string;releaseId?:string;deleted?:boolean;history?:MilestoneChange[]};
export type Planning={edges:SpecEdge[];milestones:Milestone[];removedEdges?:string[]};
const obj=(x:unknown)=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('計画データ形式不正');return x as Record<string,unknown>};
const str=(x:unknown,max:number)=>{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('計画入力不正');return x.trim()};
const list=(x:unknown,max:number)=>{if(!Array.isArray(x)||x.length>max)throw Error('計画件数上限');return x as unknown[]};
export function validatePlanning(input:unknown,projects:readonly {id:string}[],releases:readonly {id:string;projectId:string}[]=[]):Planning{
 const raw=obj(input),projectIds=new Set(projects.map(p=>p.id)),seen=new Set<string>(),degree=new Map<string,number>(),out=new Map<string,string[]>();
 const removedEdges=raw.removedEdges===undefined?undefined:list(raw.removedEdges,20000).map(v=>{const id=str(v,61),[from,to,...rest]=id.split(':');if(rest.length||!officialIds.has(from)||!officialIds.has(to)||from===to)throw Error('解除済み仕様依存ID不正');return id});
 const removed=new Set(removedEdges??[]);if(removed.size!==(removedEdges?.length??0))throw Error('解除済み依存ID重複');
 const releaseMap=new Map(releases.map(r=>[r.id,r.projectId]));
 const edges=list(raw.edges,20000).map(v=>{const x=obj(v),from=str(x.from,30),to=str(x.to,30),id=from+':'+to;if(x.id!==id||!officialIds.has(from)||!officialIds.has(to)||from===to||seen.has(id)||removed.has(id))throw Error('仕様依存ID・重複・自己参照不正');seen.add(id);degree.set(from,(degree.get(from)??0)+1);if(!degree.has(to))degree.set(to,0);const targets=out.get(to)??[];targets.push(from);out.set(to,targets);return {id,from,to}});
 const queue=[...degree].filter(([,n])=>n===0).map(([id])=>id);let visited=0;
 for(let i=0;i<queue.length;i++){const id=queue[i];visited++;for(const next of out.get(id)??[]){const n=degree.get(next)!-1;degree.set(next,n);if(n===0)queue.push(next)}}
 if(visited!==degree.size)throw Error('仕様依存の循環を検出しました');
 const milestoneIds=new Set<string>();
 const milestones=list(raw.milestones,10000).map(v=>{const x=obj(v),id=str(x.id,100),projectId=str(x.projectId,100),title=str(x.title,200),due=str(x.due,10),status=x.status;
 if(milestoneIds.has(id)||!projectIds.has(projectId)||!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due||(status!=='planned'&&status!=='active'&&status!=='done'))throw Error('マイルストーン参照・日付・状態不正');milestoneIds.add(id);
 const specIds=list(x.specIds,2950).map(v=>str(v,30));if(new Set(specIds).size!==specIds.length||specIds.some(id=>!officialIds.has(id)))throw Error('マイルストーン仕様ID不正');
 const start=x.start===undefined?undefined:str(x.start,10),releaseId=x.releaseId===undefined?undefined:str(x.releaseId,100);
 if(start&&(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start||start>due))throw Error('開始日不正');
 if(releaseId&&releaseMap.get(releaseId)!==projectId)throw Error('マイルストーンの版参照不正');
 if(x.deleted!==undefined&&typeof x.deleted!=='boolean')throw Error('削除状態不正');
 const history=x.history===undefined?undefined:list(x.history,200).map(v=>{const h=obj(v),at=str(h.at,40),action=h.action,oldTitle=str(h.title,200),oldDue=str(h.due,10),oldStatus=h.status,oldStart=h.start===undefined?undefined:str(h.start,10),oldRelease=h.releaseId===undefined?undefined:str(h.releaseId,100),oldSpecs=list(h.specIds,2950).map(v=>str(v,30));
 if(!Number.isFinite(Date.parse(at))||(action!=='edit'&&action!=='status'&&action!=='delete')||(oldStatus!=='planned'&&oldStatus!=='active'&&oldStatus!=='done')||!/^\d{4}-\d{2}-\d{2}$/.test(oldDue)||!Number.isFinite(Date.parse(oldDue))||new Date(oldDue).toISOString().slice(0,10)!==oldDue||new Set(oldSpecs).size!==oldSpecs.length||oldSpecs.some(id=>!officialIds.has(id))||oldStart&&(!/^\d{4}-\d{2}-\d{2}$/.test(oldStart)||!Number.isFinite(Date.parse(oldStart))||new Date(oldStart).toISOString().slice(0,10)!==oldStart||oldStart>oldDue))throw Error('マイルストーン履歴不正');
 return {at,action,title:oldTitle,due:oldDue,status:oldStatus,specIds:oldSpecs,...(oldStart?{start:oldStart}:{}),...(oldRelease?{releaseId:oldRelease}:{})} as MilestoneChange});
 return {id,projectId,title,due,status,specIds,...(start?{start}:{}),...(releaseId?{releaseId}:{}),...(x.deleted?{deleted:true}:{}),...(history?{history}:{})} as Milestone});
 return {edges,milestones,...(removedEdges?.length?{removedEdges}:{})};
}
export const emptyPlanning=():Planning=>({edges:[],milestones:[]});
function set(d:Data,p:Planning):Data{return {...d,planning:validatePlanning(p,d.projects,d.releases??[])}}
export function addSpecEdge(d:Data,from:string,to:string){const p=d.planning??emptyPlanning();if(p.removedEdges?.includes(from+':'+to))throw Error('解除済み依存は再登録できません（旧バックアップ復活防止）');return set(d,{...p,edges:[...p.edges,{id:from+':'+to,from,to}]})}
export function removeSpecEdge(d:Data,id:string){const p=d.planning??emptyPlanning();if(!p.edges.some(e=>e.id===id))throw Error('仕様依存なし');return set(d,{...p,edges:p.edges.filter(e=>e.id!==id),removedEdges:[...(p.removedEdges??[]),id]})}
export function addMilestone(d:Data,projectId:string,title:string,due:string,specIds:string[],start?:string,releaseId?:string){const p=d.planning??emptyPlanning();return set(d,{...p,milestones:[...p.milestones,{id:crypto.randomUUID(),projectId,title,due,specIds,status:'planned',...(start?{start}:{}),...(releaseId?{releaseId}:{})}]})}
export function setMilestoneStatus(d:Data,id:string,status:Milestone['status']){const p=d.planning??emptyPlanning();return changeMilestone(d,id,'status',m=>({...m,status}))}
export function mergePlanning(a:Planning|undefined,b:Planning|undefined,projects:Data['projects'],releases:NonNullable<Data['releases']>=[]){
 if(!a&&!b)return undefined;
 const removedEdges=[...new Set([...(a?.removedEdges??[]),...(b?.removedEdges??[])])],removed=new Set(removedEdges);
 return validatePlanning({edges:mergeRecords(a?.edges??[],b?.edges??[],'仕様依存競合').filter(e=>!removed.has(e.id)),milestones:mergeRecords(a?.milestones??[],b?.milestones??[],'マイルストーン競合'),removedEdges},projects,releases)
}
export function graphNeighbors(p:Planning,id:string){return {requires:p.edges.filter(e=>e.from===id),requiredBy:p.edges.filter(e=>e.to===id)}}

function changeMilestone(d:Data,id:string,action:MilestoneChange['action'],fn:(m:Milestone)=>Milestone){
 const p=d.planning??emptyPlanning(),old=p.milestones.find(m=>m.id===id&&!m.deleted);if(!old)throw Error('マイルストーンなし');
 const {title,due,status,specIds,start,releaseId}=old;const history=[...(old.history??[]),{at:new Date().toISOString(),action,title,due,status,specIds,...(start?{start}:{}),...(releaseId?{releaseId}:{})}];
 if(history.length>200)throw Error('履歴上限200件');
 return set(d,{...p,milestones:p.milestones.map(m=>m.id===id?{...fn(m),history}:m)});
}
export function editMilestone(d:Data,id:string,title:string,due:string,specIds:string[],start?:string,releaseId?:string){return changeMilestone(d,id,'edit',m=>({...m,title,due,specIds,start:start||undefined,releaseId:releaseId||undefined}))}
export function deleteMilestone(d:Data,id:string){return changeMilestone(d,id,'delete',m=>({...m,deleted:true}))}
export function traceDependencies(p:Planning,id:string,direction:'requires'|'requiredBy'){
 const index=new Map<string,string[]>();for(const e of p.edges){const [a,b]=direction==='requires'?[e.from,e.to]:[e.to,e.from];const v=index.get(a)??[];v.push(b);index.set(a,v)}
 const visited=new Set([id]),queue=[{id,depth:0}];for(let i=0;i<queue.length;i++){const row=queue[i];for(const next of index.get(row.id)??[]){if(visited.has(next))continue;visited.add(next);queue.push({id:next,depth:row.depth+1})}}return queue.slice(1);
}
export function graphOverview(p:Planning){
 const nodes=new Set<string>(),degree=new Map<string,number>(),out=new Map<string,string[]>(),depth=new Map<string,number>();
 for(const e of p.edges){nodes.add(e.from);nodes.add(e.to);degree.set(e.from,(degree.get(e.from)??0)+1);const list=out.get(e.to)??[];list.push(e.from);out.set(e.to,list)}
 const queue=[...nodes].filter(id=>!degree.get(id));for(const id of queue)depth.set(id,0);
 for(let i=0;i<queue.length;i++){const id=queue[i];for(const next of out.get(id)??[]){depth.set(next,Math.max(depth.get(next)??0,(depth.get(id)??0)+1));degree.set(next,degree.get(next)!-1);if(!degree.get(next))queue.push(next)}}
 const levels=new Map<number,number>();for(const n of depth.values())levels.set(n,(levels.get(n)??0)+1);return {nodes:nodes.size,edges:p.edges.length,isolated:officialIds.size-nodes.size,levels:[...levels].sort((a,b)=>a[0]-b[0]).map(([depth,count])=>({depth,count}))};
}
export function overdueMilestones(p:Planning,today:string){return p.milestones.filter(m=>!m.deleted&&m.status!=='done'&&m.due<today)}
