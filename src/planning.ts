import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {mergeRecords} from './merge.ts';
const officialIds=new Set(specs.map(s=>s.id));
export type SpecEdge={id:string;from:string;to:string;revision?:number};
export type WorkMetrics={progress?:number;plannedHours?:number;actualHours?:number;actualStart?:string;actualEnd?:string;overrunReason?:string};
export type MilestoneChange={at:string;action:'edit'|'status'|'delete'|'restore';title:string;due:string;status:'planned'|'active'|'done';start?:string;releaseId?:string;specIds:string[];dependsOn?:string[];work?:WorkMetrics};
export type Milestone={id:string;projectId:string;title:string;due:string;status:'planned'|'active'|'done';specIds:string[];start?:string;releaseId?:string;deleted?:boolean;history?:MilestoneChange[];dependsOn?:string[];work?:WorkMetrics};
export type Planning={edges:SpecEdge[];milestones:Milestone[];removedEdges?:string[];removedRevisions?:Record<string,number>;planTemplates?:StoredPlanTemplate[]};
const obj=(x:unknown)=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('計画データ形式不正');return x as Record<string,unknown>};
const str=(x:unknown,max:number)=>{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error('計画入力不正');return x.trim()};
const list=(x:unknown,max:number)=>{if(!Array.isArray(x)||x.length>max)throw Error('計画件数上限');return x as unknown[]};
function validateWork(input:unknown):WorkMetrics{
 const x=obj(input),work:WorkMetrics={};
 for(const key of ['progress','plannedHours','actualHours'] as const){const v=x[key];if(v===undefined)continue;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>(key==='progress'?100:1000000))throw Error('工数・進捗値不正');work[key]=v}
 for(const key of ['actualStart','actualEnd'] as const){if(x[key]===undefined)continue;const v=str(x[key],10);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('実績日不正');work[key]=v}
 if(x.overrunReason!==undefined)work.overrunReason=str(x.overrunReason,2000);
 if(work.actualEnd&&(!work.actualStart||work.actualStart>work.actualEnd))throw Error('実績日の順序不正');return work
}
export function validatePlanning(input:unknown,projects:readonly {id:string}[],releases:readonly {id:string;projectId:string}[]=[]):Planning{
 const raw=obj(input),projectIds=new Set(projects.map(p=>p.id)),seen=new Set<string>(),degree=new Map<string,number>(),out=new Map<string,string[]>();
 const removedEdges=raw.removedEdges===undefined?undefined:list(raw.removedEdges,20000).map(v=>{const id=str(v,61),[from,to,...rest]=id.split(':');if(rest.length||!officialIds.has(from)||!officialIds.has(to)||from===to)throw Error('解除済み仕様依存ID不正');return id});
 const removed=new Set(removedEdges??[]);if(removed.size!==(removedEdges?.length??0))throw Error('解除済み依存ID重複');
 const removedRevisions:Record<string,number>={};if(raw.removedRevisions!==undefined){const rr=obj(raw.removedRevisions);for(const [id,v] of Object.entries(rr)){if(!removed.has(id)||!Number.isSafeInteger(v)||Number(v)<1||Number(v)>1000000)throw Error('解除世代不正');removedRevisions[id]=Number(v)}}
 const releaseMap=new Map(releases.map(r=>[r.id,r.projectId]));
 const edges=list(raw.edges,20000).map(v=>{const x=obj(v),from=str(x.from,30),to=str(x.to,30),id=from+':'+to;if(x.id!==id||!officialIds.has(from)||!officialIds.has(to)||from===to||seen.has(id)||removed.has(id))throw Error('仕様依存ID・重複・自己参照不正');seen.add(id);degree.set(from,(degree.get(from)??0)+1);if(!degree.has(to))degree.set(to,0);const targets=out.get(to)??[];targets.push(from);out.set(to,targets);const revision=x.revision===undefined?undefined:Number(x.revision);if(revision!==undefined&&(!Number.isSafeInteger(revision)||revision<2||revision>1000000||typeof x.revision!=='number'))throw Error('依存世代不正');return {id,from,to,...(revision?{revision}:{})}});
 const queue=[...degree].filter(([,n])=>n===0).map(([id])=>id);let visited=0;
 for(let i=0;i<queue.length;i++){const id=queue[i];visited++;for(const next of out.get(id)??[]){const n=degree.get(next)!-1;degree.set(next,n);if(n===0)queue.push(next)}}
 if(visited!==degree.size)throw Error('仕様依存の循環を検出しました');
 const milestoneIds=new Set<string>();
 const milestones=list(raw.milestones,10000).map(v=>{const x=obj(v),id=str(x.id,100),projectId=str(x.projectId,100),title=str(x.title,200),due=str(x.due,10),status=x.status;
 if(milestoneIds.has(id)||!projectIds.has(projectId)||!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due||(status!=='planned'&&status!=='active'&&status!=='done'))throw Error('マイルストーン参照・日付・状態不正');milestoneIds.add(id);
 const specIds=list(x.specIds,2950).map(v=>str(v,30));if(new Set(specIds).size!==specIds.length||specIds.some(id=>!officialIds.has(id)))throw Error('マイルストーン仕様ID不正');
 const dependsOn=x.dependsOn===undefined?undefined:list(x.dependsOn,1000).map(v=>str(v,100));if(dependsOn&&(new Set(dependsOn).size!==dependsOn.length||dependsOn.includes(id)))throw Error('マイルストーン依存不正');
 const start=x.start===undefined?undefined:str(x.start,10),releaseId=x.releaseId===undefined?undefined:str(x.releaseId,100);
 if(start&&(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start||start>due))throw Error('開始日不正');
 if(releaseId&&releaseMap.get(releaseId)!==projectId)throw Error('マイルストーンの版参照不正');
 if(x.deleted!==undefined&&typeof x.deleted!=='boolean')throw Error('削除状態不正');
 const history=x.history===undefined?undefined:list(x.history,200).map(v=>{const h=obj(v),at=str(h.at,40),action=h.action,oldTitle=str(h.title,200),oldDue=str(h.due,10),oldStatus=h.status,oldStart=h.start===undefined?undefined:str(h.start,10),oldRelease=h.releaseId===undefined?undefined:str(h.releaseId,100),oldSpecs=list(h.specIds,2950).map(v=>str(v,30));
 if(!Number.isFinite(Date.parse(at))||(action!=='edit'&&action!=='status'&&action!=='delete'&&action!=='restore')||(oldStatus!=='planned'&&oldStatus!=='active'&&oldStatus!=='done')||!/^\d{4}-\d{2}-\d{2}$/.test(oldDue)||!Number.isFinite(Date.parse(oldDue))||new Date(oldDue).toISOString().slice(0,10)!==oldDue||new Set(oldSpecs).size!==oldSpecs.length||oldSpecs.some(id=>!officialIds.has(id))||oldStart&&(!/^\d{4}-\d{2}-\d{2}$/.test(oldStart)||!Number.isFinite(Date.parse(oldStart))||new Date(oldStart).toISOString().slice(0,10)!==oldStart||oldStart>oldDue))throw Error('マイルストーン履歴不正');
 const oldDeps=h.dependsOn===undefined?undefined:list(h.dependsOn,1000).map(v=>str(v,100));if(oldDeps&&new Set(oldDeps).size!==oldDeps.length)throw Error('履歴依存重複');return {at,action,title:oldTitle,due:oldDue,status:oldStatus,specIds:oldSpecs,...(oldStart?{start:oldStart}:{}),...(oldRelease?{releaseId:oldRelease}:{}),...(oldDeps?{dependsOn:oldDeps}:{}),...(h.work!==undefined?{work:validateWork(h.work)}:{})} as MilestoneChange});
 return {id,projectId,title,due,status,specIds,...(start?{start}:{}),...(releaseId?{releaseId}:{}),...(x.deleted?{deleted:true}:{}),...(history?{history}:{}),...(dependsOn?{dependsOn}:{}),...(x.work!==undefined?{work:validateWork(x.work)}:{})} as Milestone});
 const byId=new Map(milestones.map(m=>[m.id,m])),degrees=new Map<string,number>(),children=new Map<string,string[]>();
 for(const m of milestones.filter(m=>!m.deleted)){degrees.set(m.id,m.dependsOn?.length??0);for(const id of m.dependsOn??[]){const dep=byId.get(id);if(!dep||dep.deleted||dep.projectId!==m.projectId)throw Error('マイルストーン依存先不正');const next=children.get(id)??[];next.push(m.id);children.set(id,next)}}
 const ready=[...degrees].filter(([,n])=>n===0).map(([id])=>id);for(let i=0;i<ready.length;i++)for(const id of children.get(ready[i])??[]){degrees.set(id,degrees.get(id)!-1);if(!degrees.get(id))ready.push(id)}if(ready.length!==degrees.size)throw Error('マイルストーン依存循環');
 return {edges,milestones,...(removedEdges?.length?{removedEdges}:{}),...(Object.keys(removedRevisions).length?{removedRevisions}:{}),...(raw.planTemplates!==undefined?{planTemplates:validatePlanLibrary(raw.planTemplates)}:{})};
}
export const emptyPlanning=():Planning=>({edges:[],milestones:[]});
function set(d:Data,p:Planning):Data{return {...d,planning:validatePlanning(p,d.projects,d.releases??[])}}
export function addSpecEdge(d:Data,from:string,to:string){const p=d.planning??emptyPlanning();if(p.removedEdges?.includes(from+':'+to))throw Error('解除済み依存は再登録できません（旧バックアップ復活防止）');return set(d,{...p,edges:[...p.edges,{id:from+':'+to,from,to}]})}
export function removeSpecEdge(d:Data,id:string){const p=d.planning??emptyPlanning();if(!p.edges.some(e=>e.id===id))throw Error('仕様依存なし');const revision=(p.edges.find(e=>e.id===id)?.revision??0)+1;return set(d,{...p,edges:p.edges.filter(e=>e.id!==id),removedEdges:[...(p.removedEdges??[]),id],...(revision>1?{removedRevisions:{...p.removedRevisions,[id]:revision}}:{})})}
export function addMilestone(d:Data,projectId:string,title:string,due:string,specIds:string[],start?:string,releaseId?:string){const p=d.planning??emptyPlanning();return set(d,{...p,milestones:[...p.milestones,{id:crypto.randomUUID(),projectId,title,due,specIds,status:'planned',...(start?{start}:{}),...(releaseId?{releaseId}:{})}]})}
export function setMilestoneStatus(d:Data,id:string,status:Milestone['status']){const p=d.planning??emptyPlanning();return changeMilestone(d,id,'status',m=>({...m,status}))}
export function mergePlanning(a:Planning|undefined,b:Planning|undefined,projects:Data['projects'],releases:NonNullable<Data['releases']>=[]){
 if(!a&&!b)return undefined;
 const states=new Map<string,{revision:number;edge?:SpecEdge}>();
 for(const p of [a,b]){for(const e of p?.edges??[]){const revision=e.revision??0,old=states.get(e.id);if(!old||revision>old.revision)states.set(e.id,{revision,edge:e})}for(const id of p?.removedEdges??[]){const revision=p?.removedRevisions?.[id]??1,old=states.get(id);if(!old||revision>=old.revision)states.set(id,{revision})}}
 const edges:SpecEdge[]=[],removedEdges:string[]=[],removedRevisions:Record<string,number>={};for(const [id,v] of states){if(v.edge)edges.push(v.edge);else{removedEdges.push(id);if(v.revision>1)removedRevisions[id]=v.revision}}
 return validatePlanning({edges,milestones:mergeRecords(a?.milestones??[],b?.milestones??[],'マイルストーン競合'),removedEdges,removedRevisions,...(a?.planTemplates||b?.planTemplates?{planTemplates:mergeRecords(a?.planTemplates??[],b?.planTemplates??[],'計画テンプレート競合')}: {})},projects,releases)
}
export function graphNeighbors(p:Planning,id:string){return {requires:p.edges.filter(e=>e.from===id),requiredBy:p.edges.filter(e=>e.to===id)}}

function changeMilestone(d:Data,id:string,action:MilestoneChange['action'],fn:(m:Milestone)=>Milestone){
 const p=d.planning??emptyPlanning(),old=p.milestones.find(m=>m.id===id&&(action==='restore'?m.deleted:!m.deleted));if(!old)throw Error('マイルストーンなし');
 const {title,due,status,specIds,start,releaseId,dependsOn,work}=old;const history=[...(old.history??[]),{at:new Date().toISOString(),action,title,due,status,specIds,...(start?{start}:{}),...(releaseId?{releaseId}:{}),...(dependsOn?{dependsOn}:{}),...(work?{work}:{})}];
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

export function reinstateSpecEdge(d:Data,id:string){const p=d.planning??emptyPlanning();if(!p.removedEdges?.includes(id))throw Error('解除済み依存なし');const [from,to]=id.split(':'),revision=(p.removedRevisions?.[id]??1)+1,removedRevisions={...p.removedRevisions};delete removedRevisions[id];return set(d,{...p,edges:[...p.edges,{id,from,to,revision}],removedEdges:p.removedEdges.filter(x=>x!==id),removedRevisions})}
export function setMilestoneDependencies(d:Data,id:string,dependsOn:string[]){return changeMilestone(d,id,'edit',m=>({...m,dependsOn}))}
export function milestoneCriticalPath(p:Planning,projectId:string){
 const rows=p.milestones.filter(m=>!m.deleted&&m.projectId===projectId),byId=new Map(rows.map(m=>[m.id,m])),deg=new Map(rows.map(m=>[m.id,m.dependsOn?.length??0])),out=new Map<string,string[]>(),score=new Map<string,number>(),prev=new Map<string,string>();
 for(const m of rows)for(const id of m.dependsOn??[]){const v=out.get(id)??[];v.push(m.id);out.set(id,v)}
 const queue=rows.filter(m=>!deg.get(m.id)).map(m=>m.id),missing=rows.filter(m=>!m.start).length;
 const duration=(m:Milestone)=>m.start?(Date.parse(m.due)-Date.parse(m.start))/86400000+1:0;
 for(let i=0;i<queue.length;i++){const id=queue[i],m=byId.get(id)!;score.set(id,(score.get(id)??0)+duration(m));for(const next of out.get(id)??[]){if((score.get(id)??0)>(score.get(next)??-1)){score.set(next,score.get(id)!);prev.set(next,id)}deg.set(next,deg.get(next)!-1);if(!deg.get(next))queue.push(next)}}
 const end=[...score].sort((a,b)=>b[1]-a[1])[0],path:string[]=[];if(end)for(let id:string|undefined=end[0];id;id=prev.get(id))path.unshift(id);
 const conflicts=rows.flatMap(m=>(m.dependsOn??[]).filter(id=>!!m.start&&byId.get(id)!.due>=m.start).map(id=>({id:m.id,dependencyId:id})));
 return {path:missing?[]:path,days:missing?null:end?.[1]??0,missing,conflicts};
}

export function setMilestoneWork(d:Data,id:string,work:WorkMetrics){return changeMilestone(d,id,'edit',m=>({...m,work:validateWork(work)}))}
export function compareMilestoneWork(m:Milestone){const w=m.work??{},days=(a:string,b:string)=>(Date.parse(b)-Date.parse(a))/86400000+1;
 const plannedDays=m.start?days(m.start,m.due):null,actualDays=w.actualStart&&w.actualEnd?days(w.actualStart,w.actualEnd):null;
 return {plannedDays,actualDays,dayDelta:plannedDays!==null&&actualDays!==null?actualDays-plannedDays:null,hourDelta:w.plannedHours!==undefined&&w.actualHours!==undefined?w.actualHours-w.plannedHours:null,finishDelta:w.actualEnd?(Date.parse(w.actualEnd)-Date.parse(m.due))/86400000:null};
}

export function restoreMilestone(d:Data,id:string){const old=d.planning?.milestones.find(m=>m.id===id&&m.deleted);if(!old)throw Error('削除済みマイルストーンなし');if(!d.projects.some(p=>p.id===old.projectId&&!p.deleted&&!p.archived))throw Error('作品を先に復元してください');return changeMilestone(d,id,'restore',m=>({...m,deleted:undefined}))}
export function summarizeMilestoneWork(rows:readonly Milestone[],today:string){
 const active=rows.filter(m=>!m.deleted),compared=active.filter(m=>m.work?.plannedHours!==undefined&&m.work?.actualHours!==undefined),progress=active.filter(m=>m.work?.progress!==undefined);
 return {count:active.length,done:active.filter(m=>m.status==='done').length,progressRecorded:progress.length,meanProgress:progress.length?progress.reduce((n,m)=>n+m.work!.progress!,0)/progress.length:null,plannedHours:compared.reduce((n,m)=>n+m.work!.plannedHours!,0),actualHours:compared.reduce((n,m)=>n+m.work!.actualHours!,0),compared:compared.length,overBudget:compared.filter(m=>m.work!.actualHours!>m.work!.plannedHours!).length,overdue:active.filter(m=>m.status!=='done'&&m.due<today).length,lateFinish:active.filter(m=>!!m.work?.actualEnd&&m.work.actualEnd>m.due).length};
}
export function milestoneProgressHistory(m:Milestone){return (m.history??[]).filter(h=>h.work?.progress!==undefined).map(h=>({at:h.at,progress:h.work!.progress!}));}

export type PlanTemplate={name:string;category?:string;items:{title:string;startOffset?:number;dueOffset:number;specIds:string[];plannedHours?:number;prerequisites:number[]}[]};
const dayMS=86400000;
function dateValue(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('基準日不正');return Date.parse(s)}
export function makePlanTemplate(d:Data,projectId:string,name:string):PlanTemplate{
 const rows=(d.planning?.milestones??[]).filter(m=>m.projectId===projectId&&!m.deleted);if(!rows.length||rows.length>200)throw Error('テンプレート対象は1〜200件');const anchor=Math.min(...rows.map(m=>dateValue(m.start??m.due))),idx=new Map(rows.map((m,i)=>[m.id,i]));
 return {name:str(name,100),items:rows.map(m=>({title:m.title,...(m.start?{startOffset:(dateValue(m.start)-anchor)/dayMS}:{}),dueOffset:(dateValue(m.due)-anchor)/dayMS,specIds:[...m.specIds],...(m.work?.plannedHours!==undefined?{plannedHours:m.work.plannedHours}:{}),prerequisites:(m.dependsOn??[]).map(id=>{const i=idx.get(id);if(i===undefined)throw Error('前提マイルストーンなし');return i})}))};
}
export function applyPlanTemplate(d:Data,projectId:string,input:unknown,anchor:string):Data{
 if(!d.projects.some(p=>p.id===projectId&&!p.archived&&!p.deleted))throw Error('複製先作品不正');
 const raw=validatePlanTemplate(input);const rows=list(raw.items,200);if(!rows.length)throw Error('テンプレート空');const base=dateValue(anchor),ids=rows.map(()=>crypto.randomUUID()),p=d.planning??emptyPlanning();
 function date(offset:unknown){if(typeof offset!=='number'||!Number.isSafeInteger(offset)||offset<0||offset>36500)throw Error('日程オフセット不正');return new Date(base+offset*dayMS).toISOString().slice(0,10)}
 const milestones=rows.map((item,i)=>{const x=obj(item),prerequisites=list(x.prerequisites,200).map(v=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>=ids.length||v===i)throw Error('テンプレート前提不正');return ids[v]});return {id:ids[i],projectId,title:str(x.title,200),due:date(x.dueOffset),...(x.startOffset!==undefined?{start:date(x.startOffset)}:{}),status:'planned' as const,specIds:list(x.specIds,2950).map(v=>str(v,30)),dependsOn:prerequisites,...(x.plannedHours!==undefined?{work:validateWork({plannedHours:x.plannedHours})}:{})}});
 return set(d,{...p,milestones:[...p.milestones,...milestones]});
}
export function cloneProjectPlan(d:Data,source:string,target:string,anchor:string){if(source===target)throw Error('同一作品への複製はテンプレート適用を利用してください');return applyPlanTemplate(d,target,makePlanTemplate(d,source,'作品間計画複製'),anchor)}

export type StoredPlanTemplate={id:string;template:PlanTemplate;history:{at:string;template:PlanTemplate}[];deleted?:boolean};
export function validatePlanTemplate(input:unknown):PlanTemplate{
 const x=obj(input),name=str(x.name,100),raw=list(x.items,200);if(!raw.length)throw Error('テンプレート空');
 const offset=(v:unknown)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>36500)throw Error('日程オフセット不正');return v};
 const items=raw.map((v,i)=>{const m=obj(v),dueOffset=offset(m.dueOffset),startOffset=m.startOffset===undefined?undefined:offset(m.startOffset);if(startOffset!==undefined&&startOffset>dueOffset)throw Error('開始日不正');const specIds=list(m.specIds,2950).map(x=>str(x,30));if(new Set(specIds).size!==specIds.length||specIds.some(id=>!officialIds.has(id)))throw Error('テンプレート仕様ID不正');const prerequisites=list(m.prerequisites,200).map(v=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>=raw.length||v===i)throw Error('テンプレート前提不正');return v});if(new Set(prerequisites).size!==prerequisites.length)throw Error('前提重複');return {title:str(m.title,200),dueOffset,...(startOffset!==undefined?{startOffset}:{}),specIds,prerequisites,...(m.plannedHours!==undefined?{plannedHours:validateWork({plannedHours:m.plannedHours}).plannedHours}:{})}});
 const degrees=items.map(m=>m.prerequisites.length),out=items.map(()=>[] as number[]);items.forEach((m,i)=>m.prerequisites.forEach(j=>out[j].push(i)));const q=degrees.flatMap((v,i)=>v===0?[i]:[]);for(let i=0;i<q.length;i++)for(const j of out[q[i]])if(--degrees[j]===0)q.push(j);if(q.length!==items.length)throw Error('テンプレート依存循環');return {name,...(x.category!==undefined?{category:str(x.category,60)}:{}),items};
}
export function validatePlanLibrary(input:unknown):StoredPlanTemplate[]{const seen=new Set<string>();return list(input,100).map(v=>{const x=obj(v),id=str(x.id,100);if(seen.has(id))throw Error('テンプレートID重複');seen.add(id);if(x.deleted!==undefined&&typeof x.deleted!=='boolean')throw Error('テンプレート削除状態不正');const history=list(x.history,20).map(v=>{const h=obj(v),at=str(h.at,40);if(!Number.isFinite(Date.parse(at)))throw Error('テンプレート履歴日時不正');return {at,template:validatePlanTemplate(h.template)}});return {id,template:validatePlanTemplate(x.template),history,...(x.deleted?{deleted:true}:{})}})}
export function savePlanTemplate(d:Data,input:unknown,id?:string){const p=d.planning??emptyPlanning(),rows=p.planTemplates??[],template=validatePlanTemplate(input);if(id){const old=rows.find(t=>t.id===id&&!t.deleted);if(!old)throw Error('テンプレートなし');if(old.history.length>=20)throw Error('履歴上限20件');return set(d,{...p,planTemplates:rows.map(t=>t.id===id?{...t,template,history:[...t.history,{at:new Date().toISOString(),template:t.template}]}:t)})}return set(d,{...p,planTemplates:[...rows,{id:crypto.randomUUID(),template,history:[]}]})}
export function deletePlanTemplate(d:Data,id:string){const p=d.planning??emptyPlanning(),rows=p.planTemplates??[];if(!rows.some(t=>t.id===id&&!t.deleted))throw Error('テンプレートなし');return set(d,{...p,planTemplates:rows.map(t=>t.id===id?{...t,deleted:true}:t)})}
function batchChangeMilestones(d:Data,projectId:string,ids:string[],action:'edit'|'status',fn:(m:Milestone)=>Milestone){
 if(!ids.length||ids.length>200||new Set(ids).size!==ids.length)throw Error('一括編集条件不正');
 const p=d.planning??emptyPlanning(),selected=new Set(ids),at=new Date().toISOString();let count=0;
 const milestones=p.milestones.map(m=>{if(!selected.has(m.id))return m;if(m.deleted||m.projectId!==projectId)throw Error('一括編集対象不正');count++;const {title,due,status,specIds,start,releaseId,dependsOn,work}=m;const history=[...(m.history??[]),{at,action,title,due,status,specIds,...(start?{start}:{}),...(releaseId?{releaseId}:{}),...(dependsOn?{dependsOn}:{}),...(work?{work}:{})}];if(history.length>200)throw Error('履歴上限200件');return {...fn(m),history}});
 if(count!==ids.length)throw Error('一括編集対象不正');return set(d,{...p,milestones});
}
export function shiftMilestoneDates(d:Data,projectId:string,ids:string[],days:number){if(!Number.isSafeInteger(days)||Math.abs(days)>3650)throw Error('移動日数不正');const shift=(v:string)=>new Date(dateValue(v)+days*dayMS).toISOString().slice(0,10);return batchChangeMilestones(d,projectId,ids,'edit',m=>({...m,due:shift(m.due),start:m.start?shift(m.start):undefined}))}
export function milestoneSlack(p:Planning,projectId:string){const rows=p.milestones.filter(m=>m.projectId===projectId&&!m.deleted);if(rows.some(m=>!m.start))return {available:false,days:null,rows:[] as {id:string;slack:number}[]};const byId=new Map(rows.map(m=>[m.id,m])),degree=new Map(rows.map(m=>[m.id,m.dependsOn?.length??0])),out=new Map<string,string[]>(),early=new Map<string,number>(),finish=new Map<string,number>(),late=new Map<string,number>();const duration=(m:Milestone)=>(dateValue(m.due)-dateValue(m.start!))/dayMS+1;for(const m of rows)for(const id of m.dependsOn??[]){const a=out.get(id)??[];a.push(m.id);out.set(id,a)}const q=rows.filter(m=>!degree.get(m.id)).map(m=>m.id);let days=0;for(let i=0;i<q.length;i++){const id=q[i],f=(early.get(id)??0)+duration(byId.get(id)!);finish.set(id,f);days=Math.max(days,f);for(const n of out.get(id)??[]){early.set(n,Math.max(early.get(n)??0,f));degree.set(n,degree.get(n)!-1);if(!degree.get(n))q.push(n)}}for(const id of [...q].reverse()){const next=out.get(id)??[],lf=next.length?Math.min(...next.map(n=>late.get(n)!)):days;late.set(id,lf-duration(byId.get(id)!))}return {available:true,days,rows:q.map(id=>({id,slack:late.get(id)!-(early.get(id)??0)}))}}

export function restorePlanTemplate(d:Data,id:string){const p=d.planning??emptyPlanning(),rows=p.planTemplates??[];if(!rows.some(t=>t.id===id&&t.deleted))throw Error('削除済みテンプレートなし');return set(d,{...p,planTemplates:rows.map(t=>t.id===id?{...t,deleted:undefined}:t)})}
export function restorePlanTemplateRevision(d:Data,id:string,index:number){const t=d.planning?.planTemplates?.find(t=>t.id===id&&!t.deleted);if(!t||!Number.isSafeInteger(index)||!t.history[index])throw Error('テンプレート旧版なし');return savePlanTemplate(d,t.history[index].template,id)}
export function comparePlanTemplates(a:PlanTemplate,b:PlanTemplate){const rows:{index:number;fields:string[]}[]=[];for(let i=0;i<Math.max(a.items.length,b.items.length);i++){const x=a.items[i],y=b.items[i];if(!x||!y){rows.push({index:i,fields:[x?'除外':'追加']});continue}const fields=(['title','startOffset','dueOffset','specIds','plannedHours','prerequisites'] as const).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));if(fields.length)rows.push({index:i,fields})}return {nameChanged:a.name!==b.name,categoryChanged:a.category!==b.category,rows}}
export function batchMilestoneStatus(d:Data,projectId:string,ids:string[],status:Milestone['status']){return batchChangeMilestones(d,projectId,ids,'status',m=>({...m,status}))}

/** Count equal longest dependency chains by dynamic programming; enumerate only a bounded sample. */
export function criticalPathAlternatives(p:Planning,projectId:string,limit=20){
 if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error('経路表示上限不正');
 const rows=p.milestones.filter(m=>!m.deleted&&m.projectId===projectId),missing=rows.filter(m=>!m.start).length;
 if(missing||!rows.length)return {days:missing?null:0,count:0,capped:false,paths:[] as string[][],missing};
 const byId=new Map(rows.map(m=>[m.id,m])),degree=new Map(rows.map(m=>[m.id,m.dependsOn?.length??0])),out=new Map<string,string[]>(),score=new Map<string,number>(),counts=new Map<string,number>(),prev=new Map<string,string[]>(),CAP=1000000;
 for(const m of rows)for(const id of m.dependsOn??[]){if(!byId.has(id))throw Error('前提参照不正');const a=out.get(id)??[];a.push(m.id);out.set(id,a)}
 const q=rows.filter(m=>!degree.get(m.id)).map(m=>m.id);for(const id of q)counts.set(id,1);
 for(let i=0;i<q.length;i++){const id=q[i],m=byId.get(id)!;const n=(score.get(id)??0)+(Date.parse(m.due)-Date.parse(m.start!))/86400000+1;score.set(id,n);for(const next of out.get(id)??[]){const before=score.get(next)??-1;if(n>before){score.set(next,n);prev.set(next,[id]);counts.set(next,counts.get(id)!)}else if(n===before){prev.get(next)!.push(id);counts.set(next,Math.min(CAP+1,(counts.get(next)??0)+counts.get(id)!))}degree.set(next,degree.get(next)!-1);if(!degree.get(next))q.push(next)}}
 if(q.length!==rows.length)throw Error('依存循環');const days=Math.max(...score.values()),ends=q.filter(id=>score.get(id)===days),raw=ends.reduce((n,id)=>Math.min(CAP+1,n+(counts.get(id)??0)),0),paths:string[][]=[];
 for(const end of ends){if(paths.length>=limit)break;const stack:{id:string;index:number}[]=[{id:end,index:0}];while(stack.length&&paths.length<limit){const top=stack[stack.length-1],parents=prev.get(top.id)??[];if(!parents.length){paths.push(stack.map(x=>x.id).reverse());stack.pop()}else if(top.index>=parents.length)stack.pop();else stack.push({id:parents[top.index++],index:0})}}
 return {days,count:Math.min(CAP,raw),capped:raw>CAP,paths,missing}
}

/** Date-only edit preserves all non-schedule fields and prior history. */
export function editMilestoneSchedule(d:Data,id:string,start:string,due:string){
 return changeMilestone(d,id,'edit',m=>({...m,start:start||undefined,due}));
}

/** Atomically assign a release and optionally append specification IDs to selected milestones. */
export function batchMilestoneDetails(d:Data,projectId:string,ids:string[],patch:{releaseId?:string;appendSpecIds?:string[]}){
 if(patch.releaseId===undefined&&!patch.appendSpecIds?.length)throw Error('一括変更項目なし');
 if(patch.appendSpecIds&&(new Set(patch.appendSpecIds).size!==patch.appendSpecIds.length||patch.appendSpecIds.some(id=>!officialIds.has(id))))throw Error('正式仕様ID不正');
 if(patch.releaseId&&!d.releases?.some(r=>r.id===patch.releaseId&&r.projectId===projectId))throw Error('関連版参照不正');
 return batchChangeMilestones(d,projectId,ids,'edit',m=>({...m,...(patch.releaseId!==undefined?{releaseId:patch.releaseId||undefined}:{}),...(patch.appendSpecIds?.length?{specIds:[...new Set([...m.specIds,...patch.appendSpecIds])]}:{})}))
}
