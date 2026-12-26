import type {Data} from './model.ts';
import {specs,meetings} from './specs.ts';
import type {Spec} from './specs.ts';
import {recoveredOriginals} from './originals/recovered-q002-q011.ts';
import {latestAcceptanceIndex} from './acceptance.ts';
import {taskRows,isOpen,taskCounts} from './meeting.ts';
export function resolveSpec(data:Data,s:Spec){
 const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;
 const reference=s.name??recoveredOriginals[q]?.[i]??null;
 const local=q==='Q003'?data.genreOriginals?.[i]:data.meetingOriginals?.[q]?.[i];
 const conflict=local!==undefined&&reference!==null&&local!==reference;
 return {...s,name:local??reference,reference,local:local??null,conflict,source:local!==undefined?(conflict?'端末原文（回収原文と不一致）':'ユーザー確認原文'):s.name!==null?'原文登録済み':reference!==null?'回収原文（端末原文未転記）':'原文未転記'};
}
export function catalogSummary(data:Data){const rows=specs.map(s=>resolveSpec(data,s));return {total:rows.length,reference:rows.filter(s=>s.reference!==null).length,missingReference:rows.filter(s=>s.reference===null).length,conflicts:rows.filter(s=>s.conflict).length,uniqueIds:new Set(rows.map(s=>s.id)).size}}
export function catalogExport(data:Data,commit:string){if(!/^[a-f0-9]{40}$/i.test(commit))throw Error('40桁の対象SHAが必要');const index=latestAcceptanceIndex(data,commit),links=specificationTaskIndex(data);return {schema:1,kind:'specification-catalog',commit:commit.toLowerCase(),note:'正式採用、原文参照、手動受入申告を分離。外部証拠は未検証。',items:specs.map(s=>{const row=resolveSpec(data,s),e=index.get(s.id);return {...row,meeting:meetings.find(m=>m[0]===s.id.slice(0,4))?.[1]??'',acceptance:e??null,implementationProgress:specificationProgress(links.get(s.id)??[]),linkedTasks:(links.get(s.id)??[]).map(r=>({projectId:r.meeting.projectId,meetingId:r.meeting.id,topicId:r.topic.id,taskId:r.task.id,title:r.task.title,status:r.task.status,evidence:r.task.evidence??[]}))}})}}

export const implementationLabels={unlinked:'未紐付け・未評価',planned:'計画中',active:'作業中／一部報告',reported:'全関連タスク実装報告済・未検証'} as const;
export type ImplementationStatus=keyof typeof implementationLabels;
export function specificationTaskIndex(data:Data){
 const index=new Map<string,ReturnType<typeof taskRows>>();for(const row of taskRows(data.meetings??[]))for(const id of row.task.specIds??[]){const rows=index.get(id)??[];rows.push(row);index.set(id,rows)}return index;
}
export function specificationProgress(rows:ReturnType<typeof taskRows>){
 const reported=rows.filter(r=>r.task.status==='reported').length;
 const state:ImplementationStatus=!rows.length?'unlinked':reported===rows.length?'reported':rows.some(r=>r.task.status!=='planned')?'active':'planned';
 return {state,total:rows.length,reported,implementationEvidence:rows.filter(r=>r.task.evidence?.some(e=>e.kind==='implementation')).length,failedTests:rows.filter(r=>(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail').length};
}
export function specificationTotals(data:Data){const index=specificationTaskIndex(data);const totals={unlinked:0,planned:0,active:0,reported:0};for(const s of specs)totals[specificationProgress(index.get(s.id)??[]).state]++;return totals}
export function commandQueue(data:Data){const counts=taskCounts(data);return {openTopics:(data.meetings??[]).flatMap(m=>m.topics).filter(isOpen).length,documentsPending:(data.governance?.documents??[]).filter(d=>!d.revisions.at(-1)?.approval).length,unfinishedTasks:counts.planned+counts.active,blockedTasks:counts.blocked}}

export function filterSpecificationRows(data:Data,scope:string,query:string,state:string,evidence:string){
 const index=specificationTaskIndex(data),q=query.normalize('NFKC').trim().toLowerCase();
 return specs.filter(s=>!scope||s.id.startsWith(scope+'-')).map(s=>{const row=resolveSpec(data,s),progress=specificationProgress(index.get(s.id)??[]);return {...row,progress}}).filter(s=>(!q||[s.id,s.name,s.reference].join(' ').normalize('NFKC').toLowerCase().includes(q))&&(!state||s.progress.state===state)&&(!evidence||(evidence==='failed'?s.progress.failedTests>0:evidence==='missing'?s.progress.total>0&&s.progress.implementationEvidence<s.progress.total:evidence==='present'?s.progress.implementationEvidence>0:false)));
}
export function priorityQueue(data:Data){return taskRows(data.meetings??[]).filter(r=>r.task.status!=='reported').sort((a,b)=>'SABCD'.indexOf(a.task.priority??'A')-'SABCD'.indexOf(b.task.priority??'A')||a.task.title.localeCompare(b.task.title,'ja')).slice(0,20).map(r=>({id:r.task.id,title:r.task.title,priority:r.task.priority??'A',status:r.task.status,projectId:r.meeting.projectId}))}

export function specificationDetail(data:Data,id:string,sha:string){if(!/^[a-f0-9]{40}$/i.test(sha))throw Error('40桁のSHAが必要');const s=specs.find(s=>s.id===id);if(!s)throw Error('仕様IDが存在しません');const rows=specificationTaskIndex(data).get(id)??[];return {spec:resolveSpec(data,s),progress:specificationProgress(rows),tasks:rows,acceptance:latestAcceptanceIndex(data,sha).get(id)??null,history:(data.acceptance??[]).filter(x=>x.specId===id).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))}}
export function commandRiskQueue(data:Data){return taskRows(data.meetings??[]).filter(r=>r.task.status!=='reported'||(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail').map(r=>({id:r.task.id,title:r.task.title,priority:r.task.priority??'A',status:r.task.status,failed:(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail'})).sort((a,b)=>Number(b.failed)-Number(a.failed)||'SABCD'.indexOf(a.priority)-'SABCD'.indexOf(b.priority)||a.title.localeCompare(b.title,'ja')).slice(0,20)}
